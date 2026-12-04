import { computed, DestroyRef, inject } from '@angular/core';
import { patchState, signalStore, signalStoreFeature, withComputed, withMethods, withState } from '@ngrx/signals';
import {
  catchError,
  defer,
  EMPTY,
  finalize,
  forkJoin,
  isEmpty,
  map,
  type Observable,
  of,
  Subject,
  switchMap,
  take,
  takeUntil,
  tap,
} from 'rxjs';
import {
  AccountDetailsReadService,
  type AccountDetailsRead,
  type AccountDetailsReadError,
  type ResolvedAccountDetails,
} from '../services/account-details-read.service';
import {
  comparableAccountTag,
  observeAccountTag,
  type AccountDetailsFreshness,
} from '../utils/account-details-freshness';

interface ReadSlot<T> {
  data: AccountDetailsRead<T> | null;
  error: AccountDetailsReadError | null;
  loading: boolean;
}

export interface AccountDetailsTabRead {
  /** Returns false when the editor declines the existing discard or reconcile flow. */
  canRefresh(): Observable<boolean>;
  /** Reloads the active tab and returns the opaque version of its successfully loaded representation. */
  reload(accountId: number): Observable<string | null>;
}

interface AccountDetailsState<Header, Summary> {
  accountId: number | null;
  header: ReadSlot<Header>;
  summary: ReadSlot<Summary>;
  _freshness: AccountDetailsFreshness;
  unavailable: boolean;
  _refreshing: boolean;
  _tabRead: AccountDetailsTabRead | null;
}

const emptyRead = { data: null, error: null, loading: false };
interface AccountDetailsRequests<Header, Summary> {
  header(accountId: number): Observable<AccountDetailsRead<Header>>;
  summary(accountId: number): Observable<AccountDetailsRead<Summary>>;
}

export function withAccountDetailsReads<Header, Summary>(
  createRequests: () => AccountDetailsRequests<Header, Summary>,
) {
  const initialState: AccountDetailsState<Header, Summary> = {
    accountId: null,
    header: emptyRead,
    summary: emptyRead,
    _freshness: { baseline: null, warning: false, confirmed: false },
    unavailable: false,
    _refreshing: false,
    _tabRead: null,
  };

  return signalStoreFeature(
    withState(initialState),
    withComputed(({ header, summary, _refreshing, _freshness, _tabRead }) => ({
      busy: computed(() => header().loading || summary().loading || _refreshing()),
      warning: computed(() => _freshness().warning),
      confirmed: computed(() => _freshness().confirmed),
      canRefreshTab: computed(() => _tabRead() !== null),
    })),
    withMethods((store, accountReads = inject(AccountDetailsReadService)) => {
      const requests = createRequests();
      const cancelRequests = new Subject<void>();

      inject(DestroyRef).onDestroy(() => {
        cancelRequests.next();
        cancelRequests.complete();
      });

      function load<T>(
        request: () => Observable<AccountDetailsRead<T>>,
        updateSlot: (changes: Partial<ReadSlot<T>>) => void,
      ): Observable<string | null> {
        return defer(() => {
          updateSlot({ loading: true });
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
          () => requests.header(accountId),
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
          () => requests.summary(accountId),
          (changes) => patchState(store, ({ summary }) => ({ summary: { ...summary, ...changes } })),
        ).pipe(
          tap((version) => {
            if (observeFreshness) observe(version);
          }),
        );
      }

      return {
        cancelPendingReads(): void {
          cancelRequests.next();
        },

        initialise({ accountId, header, summary }: ResolvedAccountDetails<Header, Summary>): void {
          cancelRequests.next();
          const headerData = header.status === 'success' ? header.value : null;
          const summaryData = summary.status === 'success' ? summary.value : null;
          const baseline = comparableAccountTag(headerData?.etag ?? null);
          patchState(store, {
            ...initialState,
            accountId,
            _tabRead: store._tabRead(),
            header: { ...emptyRead, data: headerData, error: header.status === 'failed' ? header.error : null },
            summary: { ...emptyRead, data: summaryData, error: summary.status === 'failed' ? summary.error : null },
            _freshness: observeAccountTag({ ...initialState._freshness, baseline }, summaryData?.etag ?? null),
          });
        },

        openNote(accountId: number): void {
          cancelRequests.next();
          patchState(store, { ...initialState, accountId });
          readHeader(accountId, true).subscribe();
        },

        registerTab(read: AccountDetailsTabRead): () => void {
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
              catchError(() => EMPTY),
              finalize(() => patchState(store, { _refreshing: false })),
            )
            .subscribe((pair) => {
              if (!pair) return;
              const tag = comparableAccountTag(pair[0]);
              if (tag !== null && tag === comparableAccountTag(pair[1])) {
                patchState(store, { _freshness: { baseline: tag, warning: false, confirmed: true } });
              }
            });
        },

        retry(kind: 'header' | 'summary'): void {
          const accountId = store.accountId();
          const read = store[kind]();
          if (accountId === null || store.unavailable() || read.loading || !read.error) return;
          const request = kind === 'header' ? readHeader(accountId, true) : readSummary(accountId, true);
          request.pipe(isEmpty()).subscribe((cancelled) => {
            // A navigation can cancel the read after Retry has cleared the original error.
            if (cancelled && !store.unavailable()) {
              patchState(store, (state) => ({ [kind]: { ...state[kind], error: read.error } }));
            }
          });
        },

        dismissConfirmation(): void {
          patchState(store, ({ _freshness }) => ({ _freshness: { ..._freshness, confirmed: false } }));
        },
      };
    }),
  );
}

export function createAccountDetailsStore<Header, Summary>(requests: () => AccountDetailsRequests<Header, Summary>) {
  return signalStore(withAccountDetailsReads(requests));
}

export type AccountDetailsStore<Header, Summary> = InstanceType<
  ReturnType<typeof createAccountDetailsStore<Header, Summary>>
>;
