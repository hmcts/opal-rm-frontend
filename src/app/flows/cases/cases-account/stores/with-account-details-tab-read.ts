import { DestroyRef, effect, inject, type Signal, untracked } from '@angular/core';
import { patchState, signalStoreFeature, withMethods, withState } from '@ngrx/signals';
import { defer, finalize, map, type Observable, of, Subject, takeUntil } from 'rxjs';
import {
  GENERIC_HTTP_ERROR_MESSAGE,
  GENERIC_HTTP_ERROR_TITLE,
} from '@hmcts/opal-frontend-common/interceptors/http-error/constants';
import { GlobalStore } from '@hmcts/opal-frontend-common/stores/global';
import type { AccountDetailsTabReadConfig } from '../interfaces/account-details-tab-read-config.interface';
import {
  AccountDetailsReadService,
  type AccountDetailsRead,
  type AccountDetailsReadError,
} from '../services/account-details-read.service';

/** Shares a tab's read lifecycle without sharing its data or identity policy between feature stores. */
export function withAccountDetailsTabRead<Header, Identity, Details>(
  configure: () => AccountDetailsTabReadConfig<Header, Identity, Details>,
) {
  return signalStoreFeature(
    withState({
      accountId: null as number | null,
      data: null as AccountDetailsRead<Details> | null,
      error: null as AccountDetailsReadError | null,
      loading: false,
    }),
    withMethods((store) => {
      const config = configure();
      const reads = inject(AccountDetailsReadService);
      const global = inject(GlobalStore);
      const destroy = inject(DestroyRef);
      const cancelled = new Subject<void>();
      let expected: Identity | null = null;
      let resumable: (() => void) | undefined;
      let interrupted: { resume?: () => void } | undefined;
      destroy.onDestroy(() => {
        cancelled.next();
        cancelled.complete();
      });

      function invalidIdentity(): null {
        patchState(store, {
          data: null,
          error: { title: GENERIC_HTTP_ERROR_TITLE, message: GENERIC_HTTP_ERROR_MESSAGE, operationId: null },
        });
        return null;
      }

      function load(accountId: number, identity: Identity, observe: boolean): Observable<string | null> {
        return defer(() => {
          expected = identity;
          resumable = observe ? () => load(accountId, identity, true).subscribe() : undefined;
          patchState(store, { loading: true, error: null });
          return reads
            .read(() => config.read(accountId, identity))
            .pipe(
              map((result) => {
                if (result.status === 'unavailable') {
                  patchState(store, { data: null });
                  config.parent.markUnavailable();
                  return null;
                }
                if (result.status === 'failed') {
                  patchState(store, { error: result.error });
                  return null;
                }
                patchState(store, { data: result.value, error: null });
                if (observe) config.parent.observeTab(accountId, result.value.etag);
                return result.value.etag;
              }),
              finalize(() => patchState(store, { loading: false })),
            );
        }).pipe(takeUntil(cancelled));
      }

      function open(header: Header): void {
        const accountId = config.accountId(header);
        if (store.accountId() === accountId) return;
        cancelled.next();
        interrupted = undefined;
        expected = config.capture(header);
        patchState(store, { accountId, data: null, error: null });
        if (expected === null) {
          invalidIdentity();
          return;
        }
        load(accountId, expected, true).subscribe();
      }

      function reload(accountId: number): Observable<string | null> {
        const header = config.parent.header().data;
        if (!header || config.accountId(header.body) !== accountId) return of(null);
        const identity = config.capture(header.body);
        if (identity === null) {
          expected = null;
          return of(invalidIdentity());
        }
        return load(accountId, identity, false);
      }

      function accept(header: Header): boolean {
        if (expected !== null && config.matches(header, expected)) return true;
        invalidIdentity();
        return false;
      }

      function cancel(): void {
        if (store.loading()) interrupted = { resume: resumable };
        cancelled.next();
      }

      function resume(): void {
        const pending = interrupted;
        interrupted = undefined;
        if (global.bannerError().error && (pending || store.error())) {
          patchState(store, { error: reads.takeSharedError() });
          return;
        }
        pending?.resume?.();
      }

      return {
        open,
        reload,
        accept,
        cancel,
        resume,
        /** Connect once during tab construction; the component-scoped store releases the reader on destruction. */
        connect(header: Signal<Header>): void {
          const unregister = config.parent.registerTab({
            loading: store.loading,
            canRefresh: () => of(true),
            reload,
            accept,
            cancel,
            resume,
          });
          destroy.onDestroy(unregister);
          effect(() => {
            const context = header();
            untracked(() => open(context));
          });
        },
      };
    }),
  );
}
