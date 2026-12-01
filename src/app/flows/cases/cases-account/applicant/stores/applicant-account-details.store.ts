import { computed, DestroyRef, inject } from '@angular/core';
import { patchState, signalStore, withComputed, withMethods, withState } from '@ngrx/signals';
import {
  defaultIfEmpty,
  defer,
  finalize,
  forkJoin,
  map,
  type Observable,
  of,
  Subject,
  switchMap,
  take,
  takeUntil,
  tap,
} from 'rxjs';
import type {
  ApplicantAccountAtAGlance,
  ApplicantAccountHeaderSummary,
  ApplicantAccountRead,
} from '../../../services/opal-maintenance-service/interfaces/opal-maintenance-applicant-account.interface';
import { OpalMaintenanceService } from '../../../services/opal-maintenance-service/opal-maintenance.service';
import { AccountDetailsReadService, type AccountDetailsReadError } from '../../services/account-details-read.service';
import {
  comparableAccountTag,
  observeAccountTag,
  type AccountDetailsFreshness,
} from '../../utils/account-details-freshness';

interface ReadSlot<T> {
  data: ApplicantAccountRead<T> | null;
  error: AccountDetailsReadError | null;
  loading: boolean;
}

export interface ApplicantTabRead {
  /** Returns false when the editor declines the existing discard or reconcile flow. */
  canRefresh(): Observable<boolean>;
  /** Reloads the active tab and returns the opaque version of its successfully loaded representation. */
  reload(accountId: number): Observable<string | null>;
}

interface ApplicantAccountDetailsState {
  accountId: number | null;
  header: ReadSlot<ApplicantAccountHeaderSummary>;
  summary: ReadSlot<ApplicantAccountAtAGlance>;
  _freshness: AccountDetailsFreshness;
  unavailable: boolean;
  _refreshing: boolean;
  _tabRead: ApplicantTabRead | null;
}

const emptyRead = { data: null, error: null, loading: false };
const initialState: ApplicantAccountDetailsState = {
  accountId: null,
  header: emptyRead,
  summary: emptyRead,
  _freshness: { baseline: null, warning: false, confirmed: false },
  unavailable: false,
  _refreshing: false,
  _tabRead: null,
};

export const ApplicantAccountDetailsStore = signalStore(
  withState(initialState),
  withComputed(({ header, summary, _refreshing, _freshness, _tabRead }) => ({
    busy: computed(() => header().loading || summary().loading || _refreshing()),
    warning: computed(() => _freshness().warning),
    confirmed: computed(() => _freshness().confirmed),
    canRefreshTab: computed(() => _tabRead() !== null),
  })),
  withMethods((store, accountReads = inject(AccountDetailsReadService)) => {
    const maintenance = inject(OpalMaintenanceService);
    const cancelRequests = new Subject<void>();

    inject(DestroyRef).onDestroy(() => {
      cancelRequests.next();
      cancelRequests.complete();
    });

    function load<T>(
      request: () => Observable<ApplicantAccountRead<T>>,
      updateSlot: (changes: Partial<ReadSlot<T>>) => void,
    ): Observable<string | null> {
      return defer(() => {
        updateSlot({ loading: true, error: null });
        return accountReads.read(request).pipe(
          map((result) => {
            if (result.status === 'unavailable') {
              patchState(store, {
                unavailable: true,
                header: emptyRead,
                summary: emptyRead,
                _freshness: initialState._freshness,
              });
              cancelRequests.next();
              return null;
            }
            if (result.status === 'failed') {
              updateSlot({ loading: false, error: result.error });
              return null;
            }
            updateSlot({ data: result.value, error: null, loading: false });
            return result.value.etag;
          }),
          finalize(() => updateSlot({ loading: false })),
        );
      }).pipe(takeUntil(cancelRequests));
    }

    function observe(version: string | null): void {
      patchState(store, ({ _freshness }) => ({ _freshness: observeAccountTag(_freshness, version) }));
    }

    function readHeader(accountId: number, observeFreshness: boolean): Observable<string | null> {
      return load(
        () => maintenance.getApplicantAccountHeaderSummary(accountId),
        (changes) => patchState(store, ({ header }) => ({ header: { ...header, ...changes } })),
      ).pipe(
        tap((version) => {
          if (!observeFreshness) return;
          patchState(store, ({ _freshness, summary }) => {
            const baseline = _freshness.baseline ?? comparableAccountTag(version);
            const freshness = observeAccountTag({ ..._freshness, baseline }, version);
            return { _freshness: observeAccountTag(freshness, summary.data?.etag ?? null) };
          });
        }),
      );
    }

    function readSummary(accountId: number, observeFreshness: boolean): Observable<string | null> {
      return load(
        () => maintenance.getApplicantAccountAtAGlance(accountId),
        (changes) => patchState(store, ({ summary }) => ({ summary: { ...summary, ...changes } })),
      ).pipe(
        tap((version) => {
          if (observeFreshness) observe(version);
        }),
      );
    }

    return {
      open(accountId: number, headerOnly = false): void {
        if (store.accountId() === accountId) return;

        cancelRequests.next();
        patchState(store, { ...initialState, accountId, _tabRead: store._tabRead() });
        const header = readHeader(accountId, true);
        if (headerOnly) {
          header.subscribe();
        } else {
          forkJoin([header, readSummary(accountId, true)]).subscribe();
        }
      },

      registerTab(read: ApplicantTabRead): () => void {
        patchState(store, { _tabRead: read });
        return () => {
          if (store._tabRead() === read) patchState(store, { _tabRead: null });
        };
      },

      observeTab(accountId: number, version: string | null): void {
        if (store.accountId() === accountId) observe(version);
      },

      refresh(atAGlance: boolean): void {
        const accountId = store.accountId();
        const tab = atAGlance ? null : store._tabRead();
        if (accountId === null || !store.warning() || store.busy() || (!atAGlance && !tab)) return;

        patchState(store, { _refreshing: true });
        const reloadTab = () => (tab ? tab.reload(accountId) : readSummary(accountId, false));
        (tab ? tab.canRefresh() : of(true))
          .pipe(
            take(1),
            switchMap((confirmed) => (confirmed ? forkJoin([readHeader(accountId, false), reloadTab()]) : of(null))),
            takeUntil(cancelRequests),
            defaultIfEmpty(null),
          )
          .subscribe({
            next: (pair) => {
              if (store.accountId() !== accountId) return;
              patchState(store, { _refreshing: false });
              if (!pair) return;
              const tag = comparableAccountTag(pair[0]);
              if (tag !== null && tag === comparableAccountTag(pair[1])) {
                patchState(store, { _freshness: { baseline: tag, warning: false, confirmed: true } });
              }
            },
            error: () => patchState(store, { _refreshing: false }),
          });
      },

      retry(kind: 'header' | 'summary'): void {
        const accountId = store.accountId();
        const read = store[kind]();
        if (accountId === null || store.unavailable() || read.loading || !read.error) return;
        (kind === 'header' ? readHeader(accountId, true) : readSummary(accountId, true)).subscribe();
      },

      dismissConfirmation(): void {
        patchState(store, ({ _freshness }) => ({ _freshness: { ..._freshness, confirmed: false } }));
      },
    };
  }),
);
