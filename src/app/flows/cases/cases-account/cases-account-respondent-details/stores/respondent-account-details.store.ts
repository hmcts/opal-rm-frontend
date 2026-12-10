import { computed, DestroyRef, inject } from '@angular/core';
import { patchState, signalStore, withComputed, withMethods, withState } from '@ngrx/signals';
import { defer, EMPTY, type Observable, Subject, switchMap, takeUntil, tap } from 'rxjs';
import type {
  RespondentAccountAtAGlance,
  RespondentAccountHeaderSummary,
  RespondentAccountRead,
} from '../../../services/opal-maintenance-service/interfaces/opal-maintenance-respondent-account.interface';
import { OpalMaintenanceService } from '../../../services/opal-maintenance-service/opal-maintenance.service';
import type { RespondentAccountTab } from '../routing/cases-account-respondent-navigation';
import {
  type ApprovedOrigin,
  RespondentAccountDenialRecoveryService,
} from '../routing/respondent-account-denial-recovery.service';
import type {
  ResolvedRespondentAccountDetails,
  ResolvedRespondentRead,
} from '../routing/respondent-account-details.resolver';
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
  summary: ReadSlot<RespondentAccountAtAGlance>;
  freshness: AccountDetailsFreshness;
}

const unavailableRead = { phase: 'unavailable', data: null, error: null } as const;
const initialState: AccountDetailsState = {
  _scope: null,
  _activeTab: null,
  header: { phase: 'loading', data: null, error: null },
  summary: { phase: 'idle', data: null, error: null },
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
    const cancelRequests = new Subject<void>();
    const cancelSummaryRequests = new Subject<void>();
    let approvedOrigin: ApprovedOrigin | null = null;

    inject(DestroyRef).onDestroy(() => {
      cancelRequests.next();
      cancelRequests.complete();
      cancelSummaryRequests.complete();
    });

    function markUnavailable(): void {
      patchState(store, { header: unavailableRead, summary: unavailableRead, freshness: initialState.freshness });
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

    function readSummary(
      id: number,
      observeFreshness: boolean,
    ): Observable<AccountDetailsReadResult<RespondentAccountAtAGlance>> {
      return load(
        () => maintenance.getRespondentAccountAtAGlance(id),
        (changes) => patchState(store, ({ summary }) => ({ summary: { ...summary, ...changes } })),
      ).pipe(
        takeUntil(cancelSummaryRequests),
        tap((result) => {
          if (observeFreshness && result.status === 'success') {
            patchState(store, ({ freshness }) => ({ freshness: observeAccountTag(freshness, result.value.etag) }));
          }
        }),
      );
    }

    function refreshAccount(id: number): void {
      readHeader(id)
        .pipe(
          switchMap((header) => {
            if (header.status !== 'success' || store._activeTab() !== 'at-a-glance') return EMPTY;

            // A tab re-entry can start its own read while the refreshed Header is pending.
            cancelSummaryRequests.next();
            const tag = comparableAccountTag(header.value.etag);
            return readSummary(id, false).pipe(
              tap((summary) => {
                if (summary.status === 'success' && tag !== null && tag === comparableAccountTag(summary.value.etag)) {
                  patchState(store, { freshness: { baseline: tag, warning: false, confirmed: true } });
                }
              }),
            );
          }),
          takeUntil(cancelRequests),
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

        cancelSummaryRequests.next();
        patchState(store, { _activeTab: tab, summary: initialState.summary });
        if (tab === 'at-a-glance') readSummary(scope.accountId, true).subscribe();
      },

      refresh(): boolean {
        const scope = store._scope();
        if (
          !scope ||
          !store.freshness().warning ||
          store.header().phase === 'loading' ||
          store.summary().phase === 'loading'
        ) {
          return false;
        }
        refreshAccount(scope.accountId);
        return true;
      },

      dismissConfirmation(): void {
        patchState(store, ({ freshness }) => ({ freshness: { ...freshness, confirmed: false } }));
      },
    };
  }),
);
