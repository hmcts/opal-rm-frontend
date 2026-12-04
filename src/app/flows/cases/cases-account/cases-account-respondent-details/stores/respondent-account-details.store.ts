import { computed, DestroyRef, inject } from '@angular/core';
import { patchState, signalStore, withComputed, withMethods, withState } from '@ngrx/signals';
import { defer, forkJoin, type Observable, of, Subject, switchMap, takeUntil, tap } from 'rxjs';
import type {
  RespondentAccountAtAGlance,
  RespondentAccountHeaderSummary,
  RespondentAccountParty,
  RespondentAccountRead,
} from '../../../services/opal-maintenance-service/interfaces/opal-maintenance-respondent-account.interface';
import { OpalMaintenanceService } from '../../../services/opal-maintenance-service/opal-maintenance.service';
import {
  type AccountDetailsReadError,
  type AccountDetailsReadResult,
  AccountDetailsReadService,
} from '../../services/account-details-read.service';

import {
  comparableAccountTag,
  observeAccountTag,
  type AccountDetailsFreshness,
} from '../../utils/account-details-freshness';

type RespondentTabRead = 'summary' | 'party';
export type RespondentAccountReadKind = 'header' | RespondentTabRead;

interface ReadSlot<T> {
  phase: 'idle' | 'loading' | 'ready' | 'error' | 'unavailable';
  data: RespondentAccountRead<T> | null;
  error: AccountDetailsReadError | null;
}

interface AccountDetailsState {
  _scope: { accountId: number; selectedApplicantAccountId: number | null } | null;
  header: ReadSlot<RespondentAccountHeaderSummary>;
  summary: ReadSlot<RespondentAccountAtAGlance>;
  party: ReadSlot<RespondentAccountParty>;
  activeRead: RespondentTabRead;
  freshness: AccountDetailsFreshness;
}

const idleRead = { phase: 'idle', data: null, error: null } as const;
const unavailableRead = { phase: 'unavailable', data: null, error: null } as const;
const initialState: AccountDetailsState = {
  _scope: null,
  header: { phase: 'loading', data: null, error: null },
  summary: idleRead,
  party: idleRead,
  activeRead: 'summary',
  freshness: { baseline: null, warning: false, confirmed: false },
};

export const RespondentAccountDetailsStore = signalStore(
  withState(initialState),
  withComputed(({ header }) => ({ unavailable: computed(() => header().phase === 'unavailable') })),
  withMethods((store, accountReads = inject(AccountDetailsReadService)) => {
    const maintenance = inject(OpalMaintenanceService);
    const cancelRequests = new Subject<void>();

    inject(DestroyRef).onDestroy(() => {
      cancelRequests.next();
      cancelRequests.complete();
    });

    function markUnavailable(): void {
      patchState(store, {
        header: unavailableRead,
        summary: unavailableRead,
        party: unavailableRead,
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

        return accountReads.read(request).pipe(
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

    function observeHeader(headerTag: string | null): void {
      patchState(store, ({ freshness, summary, party, activeRead }) => {
        if (freshness.baseline !== null) return { freshness: observeAccountTag(freshness, headerTag) };
        const active = activeRead === 'party' ? party : summary;
        const tabTag = active.phase === 'ready' ? (active.data?.etag ?? null) : null;
        return {
          freshness: observeAccountTag({ ...freshness, baseline: comparableAccountTag(headerTag) }, tabTag),
        };
      });
    }

    function observeTabTag(tag: string | null): void {
      patchState(store, ({ freshness }) => ({ freshness: observeAccountTag(freshness, tag) }));
    }

    function readHeader(
      id: number,
      observeFreshness: boolean,
    ): Observable<AccountDetailsReadResult<RespondentAccountHeaderSummary>> {
      return load(
        () => maintenance.getRespondentAccountHeaderSummary(id),
        (changes) => patchState(store, ({ header }) => ({ header: { ...header, ...changes } })),
      ).pipe(
        tap((result) => {
          if (result.status !== 'success') return;
          const displayed = store.party().data?.body;
          if (displayed && displayed.respondentAccountPartyId !== result.value.body.respondentAccountPartyId) {
            patchState(store, { party: idleRead });
          }
          if (observeFreshness) observeHeader(result.value.etag);
        }),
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
        tap((result) => {
          if (observeFreshness && result.status === 'success') {
            observeTabTag(result.value.etag);
          }
        }),
      );
    }

    function readParty(header: RespondentAccountHeaderSummary, observeFreshness: boolean) {
      return load(
        () => maintenance.getRespondentDetails(header.respondentAccountId, header.respondentAccountPartyId),
        (changes) => patchState(store, ({ party }) => ({ party: { ...party, ...changes } })),
      ).pipe(
        tap((result) => {
          if (observeFreshness && result.status === 'success') {
            observeTabTag(result.value.etag);
          }
        }),
      );
    }

    function confirmRefresh(headerTag: string | null, tabTag: string | null): void {
      const tag = comparableAccountTag(headerTag);
      if (tag !== null && tag === comparableAccountTag(tabTag)) {
        patchState(store, { freshness: { baseline: tag, warning: false, confirmed: true } });
      }
    }

    function loadHeaderAndSummary(id: number, refresh: boolean): void {
      forkJoin({
        header: readHeader(id, !refresh),
        summary: readSummary(id, !refresh),
      }).subscribe(({ header, summary }) => {
        if (refresh && header.status === 'success' && summary.status === 'success') {
          confirmRefresh(header.value.etag, summary.value.etag);
        }
      });
    }

    function loadHeaderAndParty(id: number, refresh: boolean): void {
      readHeader(id, !refresh)
        .pipe(
          switchMap((header) =>
            header.status === 'success'
              ? readParty(header.value.body, !refresh).pipe(
                  tap((party) => {
                    if (refresh && party.status === 'success') confirmRefresh(header.value.etag, party.value.etag);
                  }),
                )
              : of(null),
          ),
          takeUntil(cancelRequests),
        )
        .subscribe();
    }

    function enterTab(accountId: number, activeRead: RespondentTabRead): void {
      cancelRequests.next();
      patchState(store, ({ freshness, summary }) => ({
        activeRead,
        freshness: { ...freshness, confirmed: false },
        party: idleRead,
        summary: summary.phase === 'loading' ? idleRead : summary,
      }));

      const header = store.header();
      if (activeRead === 'party') {
        if (header.phase === 'ready' && header.data) readParty(header.data.body, true).subscribe();
        if (header.phase === 'loading') loadHeaderAndParty(accountId, false);
        return;
      }

      if (header.phase === 'loading') readHeader(accountId, true).subscribe();
      const summary = store.summary();
      if (summary.phase === 'idle') readSummary(accountId, true).subscribe();
      if (summary.phase === 'ready') observeTabTag(summary.data?.etag ?? null);
    }

    return {
      open(
        accountId: number,
        selectedApplicantAccountId: number | null,
        activeRead: RespondentTabRead = 'summary',
      ): void {
        const scope = store._scope();
        if (scope?.accountId !== accountId || scope.selectedApplicantAccountId !== selectedApplicantAccountId) {
          cancelRequests.next();
          patchState(store, { ...initialState, _scope: { accountId, selectedApplicantAccountId }, activeRead });
          if (activeRead === 'party') loadHeaderAndParty(accountId, false);
          else loadHeaderAndSummary(accountId, false);
          return;
        }
        if (store.activeRead() === activeRead || store.unavailable()) return;

        enterTab(accountId, activeRead);
      },

      refresh(): void {
        const scope = store._scope();
        const activeRead = store.activeRead();
        if (
          !scope ||
          !store.freshness().warning ||
          store.header().phase === 'loading' ||
          store[activeRead]().phase === 'loading'
        )
          return;

        if (activeRead === 'party') loadHeaderAndParty(scope.accountId, true);
        else loadHeaderAndSummary(scope.accountId, true);
      },

      retry(read: RespondentAccountReadKind): void {
        const scope = store._scope();
        if (!scope || store[read]().phase !== 'error') return;

        if (read === 'header') {
          if (store.activeRead() === 'party') loadHeaderAndParty(scope.accountId, false);
          else readHeader(scope.accountId, true).subscribe();
        } else if (read === 'summary') {
          readSummary(scope.accountId, true).subscribe();
        } else {
          const header = store.header().data?.body;
          if (header) readParty(header, true).subscribe();
        }
      },

      dismissConfirmation(): void {
        patchState(store, ({ freshness }) => ({ freshness: { ...freshness, confirmed: false } }));
      },
    };
  }),
);
