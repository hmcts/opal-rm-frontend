import { GlobalStore } from '@hmcts/opal-frontend-common/stores/global';
import type { RespondentAccountAuthority } from '../../../../services/opal-maintenance-service/interfaces/opal-maintenance-respondent-authority.interface';
import { computed, DestroyRef, inject } from '@angular/core';
import { patchState, signalStore, withComputed, withMethods, withState } from '@ngrx/signals';
import { defer, EMPTY, finalize, type Observable, Subject, switchMap, takeUntil, tap } from 'rxjs';
import type {
  RespondentAccountAtAGlance,
  RespondentAccountHeaderSummary,
  RespondentAccountRead,
  RespondentAccountParty,
} from '../../../../services/opal-maintenance-service/interfaces/opal-maintenance-respondent-account.interface';
import { OpalMaintenanceService } from '../../../../services/opal-maintenance-service/opal-maintenance.service';
import { AUTHORITY_TAB } from '../../routing/constants/respondent-account-tabs.constant';
import type { RespondentAccountTab } from '../../routing/types/respondent-account-tab.type';
import type { ApprovedOrigin } from '../../routing/interfaces/approved-origin.interface';
import { RespondentAccountDenialRecoveryService } from '../../services/respondent-account-denial-recovery.service';
import type { ResolvedRespondentAccountDetails } from '../../routing/interfaces/resolved-respondent-account-details.interface';
import type { ResolvedRespondentRead } from '../../routing/types/resolved-respondent-read.type';
import {
  type AccountDetailsReadError,
  type AccountDetailsReadResult,
  AccountDetailsReadService,
} from '../../services/account-details-read.service';
import {
  type AccountDetailsFreshness,
  comparableAccountTag,
  observeAccountTag,
} from '../../utils/account-details-freshness';

interface ReadSlot<T> {
  phase: 'idle' | 'loading' | 'ready' | 'error' | 'unavailable';
  data: RespondentAccountRead<T> | null;
  error: AccountDetailsReadError | null;
}

interface AccountDetailsState {
  _scope: { accountId: number; selectedApplicantAccountId: number | null } | null;
  _activeTab: RespondentAccountTab | null;
  header: ReadSlot<RespondentAccountHeaderSummary>;
  party: ReadSlot<RespondentAccountParty>;
  summary: ReadSlot<RespondentAccountAtAGlance>;
  authority: ReadSlot<RespondentAccountAuthority>;
  freshness: AccountDetailsFreshness;
}

const unavailableRead = { phase: 'unavailable', data: null, error: null } as const;
const initialState: AccountDetailsState = {
  _scope: null,
  _activeTab: null,
  header: { phase: 'loading', data: null, error: null },
  party: { phase: 'idle', data: null, error: null },
  summary: { phase: 'idle', data: null, error: null },
  authority: { phase: 'idle', data: null, error: null },
  freshness: { baseline: null, warning: false, confirmed: false },
};

function resolvedSlot<T>(read: ResolvedRespondentRead<T>): ReadSlot<T> {
  return read.status === 'success'
    ? { phase: 'ready', data: read.value, error: null }
    : { phase: 'error', data: null, error: read.error };
}

export const RespondentAccountDetailsStore = signalStore(
  withState(initialState),
  withComputed(({ header }) => ({ unavailable: computed(() => header().phase === 'unavailable') })),
  withMethods((store, accountReads = inject(AccountDetailsReadService)) => {
    const recovery = inject(RespondentAccountDenialRecoveryService);
    const maintenance = inject(OpalMaintenanceService);
    const globalStore = inject(GlobalStore);
    const cancelRequests = new Subject<void>();
    const cancelTabRequests = new Subject<void>();
    let activeRefresh = false;
    let interrupted: { accountId: number; refresh: boolean } | null = null;
    let approvedOrigin: ApprovedOrigin | null = null;

    inject(DestroyRef).onDestroy(() => {
      cancelRequests.next();
      cancelRequests.complete();
      cancelTabRequests.complete();
    });

    function markUnavailable(): void {
      patchState(store, {
        header: unavailableRead,
        summary: unavailableRead,
        party: unavailableRead,
        authority: unavailableRead,
        freshness: initialState.freshness,
      });
      cancelRequests.next();
    }

    function load<T>(
      request: () => Observable<RespondentAccountRead<T>>,
      updateSlot: (changes: Partial<ReadSlot<T>>) => void,
    ): Observable<AccountDetailsReadResult<T>> {
      return defer(() => {
        updateSlot({ phase: 'loading', error: null });

        return accountReads
          .read(request, () => recovery.recordReadDenial(approvedOrigin, 'details'))
          .pipe(
            tap((result) => {
              if (result.status === 'unavailable') {
                markUnavailable();
              } else if (result.status === 'success') {
                updateSlot({ phase: 'ready', data: result.value, error: null });
              } else {
                updateSlot({ phase: 'error', error: result.error });
              }
            }),
          );
      }).pipe(takeUntil(cancelRequests));
    }

    function readHeader(id: number): Observable<AccountDetailsReadResult<RespondentAccountHeaderSummary>> {
      return load(
        () => maintenance.getRespondentAccountHeaderSummary(id),
        (changes) => patchState(store, ({ header }) => ({ header: { ...header, ...changes } })),
      );
    }

    function readTab<T>(
      request: () => Observable<RespondentAccountRead<T>>,
      updateSlot: (changes: Partial<ReadSlot<T>>) => void,
      observeFreshness: boolean,
    ): Observable<AccountDetailsReadResult<T>> {
      return load(request, updateSlot).pipe(
        takeUntil(cancelTabRequests),
        tap((result) => {
          if (observeFreshness && result.status === 'success') {
            patchState(store, ({ freshness }) => ({ freshness: observeAccountTag(freshness, result.value.etag) }));
          }
        }),
      );
    }

    function readSummary(
      id: number,
      observeFreshness: boolean,
    ): Observable<AccountDetailsReadResult<RespondentAccountAtAGlance>> {
      return readTab(
        () => maintenance.getRespondentAccountAtAGlance(id),
        (changes) => patchState(store, ({ summary }) => ({ summary: { ...summary, ...changes } })),
        observeFreshness,
      );
    }

    function readParty(header: RespondentAccountHeaderSummary, observeFreshness: boolean) {
      return readTab(
        () => maintenance.getRespondentDetails(header.respondentAccountId, header.respondentAccountPartyId),
        (changes) => patchState(store, ({ party }) => ({ party: { ...party, ...changes } })),
        observeFreshness,
      );
    }

    function readAuthority(id: number, observeFreshness: boolean) {
      return readTab(
        () => maintenance.getAuthorityDetails(id),
        (changes) => patchState(store, ({ authority }) => ({ authority: { ...authority, ...changes } })),
        observeFreshness,
      );
    }

    function readActiveTab(
      header: RespondentAccountHeaderSummary,
      observeFreshness: boolean,
    ): Observable<
      AccountDetailsReadResult<RespondentAccountAtAGlance | RespondentAccountParty | RespondentAccountAuthority>
    > {
      switch (store._activeTab()) {
        case 'respondent':
          return readParty(header, observeFreshness);
        case AUTHORITY_TAB:
          return readAuthority(header.respondentAccountId, observeFreshness);
        default:
          return readSummary(header.respondentAccountId, observeFreshness);
      }
    }

    function activeTabLoading(): boolean {
      return (
        store.summary().phase === 'loading' ||
        store.party().phase === 'loading' ||
        store.authority().phase === 'loading'
      );
    }

    function refreshAccount(id: number): void {
      activeRefresh = true;
      readHeader(id)
        .pipe(
          switchMap((header) => {
            if (header.status !== 'success') return EMPTY;
            const party = store.party().data?.body;
            if (party && party.respondentAccountPartyId !== header.value.body.respondentAccountPartyId) {
              patchState(store, { party: initialState.party });
            }

            // A tab re-entry can start its own read while the refreshed Header is pending.
            cancelTabRequests.next();
            const tag = comparableAccountTag(header.value.etag);
            return readActiveTab(header.value.body, false).pipe(
              tap((summary) => {
                if (summary.status === 'success' && tag !== null && tag === comparableAccountTag(summary.value.etag)) {
                  patchState(store, { freshness: { baseline: tag, warning: false, confirmed: true } });
                }
              }),
            );
          }),
          takeUntil(cancelRequests),
          finalize(() => {
            activeRefresh = false;
          }),
        )
        .subscribe();
    }

    return {
      open(
        { accountId, header, summary, approvedOrigin: origin }: ResolvedRespondentAccountDetails,
        selectedApplicantAccountId: number | null = null,
      ): boolean {
        const scope = store._scope();
        if (scope?.accountId === accountId && scope.selectedApplicantAccountId === selectedApplicantAccountId)
          return false;

        cancelRequests.next();
        interrupted = null;
        approvedOrigin = origin;
        const freshness = {
          ...initialState.freshness,
          baseline: comparableAccountTag(header.etag),
        };
        patchState(store, {
          ...initialState,
          _scope: { accountId, selectedApplicantAccountId },
          _activeTab: summary ? 'at-a-glance' : null,
          header: { phase: 'ready', data: header, error: null },
          summary: summary ? resolvedSlot(summary) : initialState.summary,
          freshness: summary?.status === 'success' ? observeAccountTag(freshness, summary.value.etag) : freshness,
        });
        return true;
      },

      selectTab(tab: RespondentAccountTab): void {
        const scope = store._scope();
        if (!scope || store.unavailable() || tab === store._activeTab()) return;

        cancelTabRequests.next();
        // Resume a cancelled Header refresh on the newly selected tab.
        const resumeHeader = interrupted?.refresh === true && store.header().phase === 'loading';
        interrupted = null;
        patchState(store, {
          _activeTab: tab,
          freshness: { ...store.freshness(), confirmed: false },
          summary: initialState.summary,
          party: initialState.party,
          authority: initialState.authority,
        });
        if (resumeHeader) {
          refreshAccount(scope.accountId);
          return;
        }
        const header = store.header().data;
        if (header && (tab !== 'respondent' || store.header().phase === 'ready'))
          readActiveTab(header.body, true).subscribe();
      },

      refresh(): boolean {
        const scope = store._scope();
        if (!scope || !store.freshness().warning || store.header().phase === 'loading' || activeTabLoading()) {
          return false;
        }
        refreshAccount(scope.accountId);
        return true;
      },

      suspendActiveTabRead(): void {
        if (interrupted) return;
        const scope = store._scope();
        const tab = store._activeTab();
        if (scope && tab && (activeRefresh || activeTabLoading())) {
          interrupted = { accountId: scope.accountId, refresh: activeRefresh };
          cancelRequests.next();
        }
      },

      resumeActiveTabRead(): void {
        const pending = interrupted;
        interrupted = null;
        const tab = store._activeTab();
        const failedRead = store.summary().error || store.party().error || store.authority().error;
        if (tab && globalStore.bannerError().error && (pending || failedRead)) {
          const error = accountReads.takeSharedError();
          patchState(store, ({ header, summary, party, authority }) => ({
            header: { ...header, phase: 'ready' as const },
            summary: tab === 'at-a-glance' ? { ...summary, phase: 'error' as const, error } : summary,
            party: tab === 'respondent' ? { ...party, phase: 'error' as const, error } : party,
            authority: tab === AUTHORITY_TAB ? { ...authority, phase: 'error' as const, error } : authority,
          }));
          return;
        }
        if (!pending) return;
        if (pending.refresh) refreshAccount(pending.accountId);
        else readActiveTab(store.header().data!.body, true).subscribe();
      },

      dismissConfirmation(): void {
        patchState(store, ({ freshness }) => ({ freshness: { ...freshness, confirmed: false } }));
      },
    };
  }),
);
