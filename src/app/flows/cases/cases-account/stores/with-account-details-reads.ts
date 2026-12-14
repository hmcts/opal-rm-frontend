import { computed, DestroyRef, inject, type Signal } from '@angular/core';
import { patchState, signalStore, signalStoreFeature, withComputed, withMethods, withState } from '@ngrx/signals';
import {
  catchError,
  defer,
  EMPTY,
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

export interface AccountDetailsTabRead<Header> {
  loading?: Signal<boolean>;
  enter?(header: Header): void;
  accept?(header: Header): boolean;
  cancel?(): void;
  resume?(): void;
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
  _tabRead: AccountDetailsTabRead<Header> | null;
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
      busy: computed(
        () => header().loading || summary().loading || _refreshing() || (_tabRead()?.loading?.() ?? false),
      ),
      warning: computed(() => _freshness().warning),
      confirmed: computed(() => _freshness().confirmed),
    })),
    withMethods((store, accountReads = inject(AccountDetailsReadService)) => {
      const requests = createRequests();
      const cancelRequests = new Subject<void>();

      inject(DestroyRef).onDestroy(() => {
        cancelRequests.next();
        cancelRequests.complete();
      });

      function markUnavailable(): void {
        patchState(store, {
          unavailable: true,
          header: emptyRead,
          summary: emptyRead,
          _freshness: initialState._freshness,
        });
        cancelRequests.next();
      }

      function load<T>(
        request: () => Observable<AccountDetailsRead<T>>,
        updateSlot: (changes: Partial<ReadSlot<T>>) => void,
      ): Observable<string | null> {
        return defer(() => {
          patchState(store, ({ _freshness }) => ({ _freshness: { ..._freshness, confirmed: false } }));
          updateSlot({ loading: true });
          return accountReads.read(request).pipe(
            map((result) => {
              if (result.status === 'unavailable') {
                markUnavailable();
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

      function readHeader(
        accountId: number,
        observeFreshness: boolean,
        tab: AccountDetailsTabRead<Header> | null = null,
      ): Observable<string | null> {
        return load(
          () => requests.header(accountId),
          (changes) => {
            if (changes.data) tab?.accept?.(changes.data.body);
            patchState(store, ({ header }) => ({ header: { ...header, ...changes } }));
          },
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
        markUnavailable,
        cancelPendingReads(): void {
          cancelRequests.next();
          store._tabRead()?.cancel?.();
        },

        initialise({ accountId, header, summary }: ResolvedAccountDetails<Header, Summary>): void {
          cancelRequests.next();
          store._tabRead()?.enter?.(header.body);
          const summaryData = summary?.status === 'success' ? summary.value : null;
          const baseline = comparableAccountTag(header.etag);
          patchState(store, {
            ...initialState,
            accountId,
            _tabRead: store._tabRead(),
            header: { ...emptyRead, data: header },
            summary: { ...emptyRead, data: summaryData, error: summary?.status === 'failed' ? summary.error : null },
            _freshness: observeAccountTag({ ...initialState._freshness, baseline }, summaryData?.etag ?? null),
          });
        },

        selectTab(atAGlance: boolean): void {
          const accountId = store.accountId();
          if (accountId === null || store.unavailable()) return;
          if (!atAGlance) {
            patchState(store, { summary: emptyRead });
            store._tabRead()?.resume?.();
            return;
          }
          const { data, error, loading } = store.summary();
          if (!data && !error && !loading) readSummary(accountId, true).subscribe();
        },

        openNote(accountId: number): void {
          cancelRequests.next();
          patchState(store, { ...initialState, accountId });
          readHeader(accountId, true).subscribe();
        },

        registerTab(read: AccountDetailsTabRead<Header>): () => void {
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
          if (accountId === null || !store.warning() || store.busy()) return;

          if (!atAGlance && !tab) {
            readHeader(accountId, true).subscribe();
            return;
          }

          patchState(store, { _refreshing: true });
          const reloadTab = () => (tab ? tab.reload(accountId) : readSummary(accountId, false));
          (tab ? tab.canRefresh() : of(true))
            .pipe(
              take(1),
              switchMap((confirmed) =>
                confirmed ? forkJoin([readHeader(accountId, false, tab), reloadTab()]) : of(null),
              ),
              takeUntil(cancelRequests),
              catchError(() => EMPTY),
              finalize(() => patchState(store, { _refreshing: false })),
            )
            .subscribe((pair) => {
              if (!pair) return;
              const refreshedHeader = store.header();
              const accepted =
                !refreshedHeader.error && refreshedHeader.data && (tab?.accept?.(refreshedHeader.data.body) ?? true);
              const tag = comparableAccountTag(pair[0]);
              if (accepted && tag !== null && tag === comparableAccountTag(pair[1])) {
                patchState(store, { _freshness: { baseline: tag, warning: false, confirmed: true } });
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
