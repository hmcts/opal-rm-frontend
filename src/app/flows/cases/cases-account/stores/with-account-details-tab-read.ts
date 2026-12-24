import { DestroyRef, effect, inject, type Signal, untracked } from '@angular/core';
import { patchState, signalStoreFeature, withMethods, withState } from '@ngrx/signals';
import { defer, finalize, map, type Observable, of, Subject, takeUntil } from 'rxjs';
import {
  GENERIC_HTTP_ERROR_MESSAGE,
  GENERIC_HTTP_ERROR_TITLE,
} from '@hmcts/opal-frontend-common/interceptors/http-error/constants';
import { GlobalStore } from '@hmcts/opal-frontend-common/stores/global';
import type { AccountDetailsTabReadConfig } from '../interfaces/account-details-tab-read-config.interface';
import { AccountDetailsReadService, type AccountDetailsReadError } from '../services/account-details-read.service';
import type { AccountDetailsRead } from '../../../services/opal-maintenance-service/interfaces/opal-maintenance-account-read.interface';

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
      let candidate: AccountDetailsRead<Details> | null = null;
      let resumable: (() => void) | undefined;
      let interrupted: { resume?: () => void } | undefined;
      destroy.onDestroy(() => {
        cancelled.next();
        cancelled.complete();
      });

      function invalidIdentity(): null {
        config.parent.dismissConfirmation();
        patchState(store, {
          data: null,
          error: store.error() ?? {
            title: GENERIC_HTTP_ERROR_TITLE,
            message: GENERIC_HTTP_ERROR_MESSAGE,
            operationId: null,
          },
        });
        return null;
      }

      function load(accountId: number, identity: Identity, observe: boolean): Observable<string | null> {
        return defer(() => {
          expected = identity;
          candidate = null;
          resumable = observe ? () => load(accountId, identity, true).subscribe() : undefined;
          config.parent.dismissConfirmation();
          patchState(store, { loading: true });
          return reads
            .read(() => config.read(accountId, observe ? identity : null))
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
                return receive(result.value, accountId, observe);
              }),
              finalize(() => patchState(store, { loading: false })),
            );
        }).pipe(takeUntil(cancelled));
      }

      function matchingIdentity(header: Header, actual: Header | Details): Identity | null {
        const identity = config.capture(header);
        return identity !== null && config.matches(actual, identity) ? identity : null;
      }

      function receive(value: AccountDetailsRead<Details>, accountId: number, observe: boolean): string | null {
        if (observe) {
          patchState(store, { data: value, error: null });
          config.parent.observeTab(accountId, value.etag);
        } else {
          candidate = value;
          const header = config.parent.header().data;
          if (header && matchingIdentity(header.body, value.body) !== null) accept(header.body);
        }
        return value.etag;
      }

      function enter(header: Header): void {
        candidate = null;
        if (expected !== null && config.matches(header, expected)) return;
        cancelled.next();
        interrupted = undefined;
        expected = null;
        patchState(store, { accountId: null, data: null, error: null });
      }

      function open(header: Header): void {
        const accountId = config.accountId(header);
        if (store.accountId() === accountId && (store.data() || store.error() || store.loading())) {
          const retained = store.data();
          if (retained) config.parent.observeTab(accountId, retained.etag);
          return;
        }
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
        candidate = null;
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
        if (candidate) {
          const identity = matchingIdentity(header, candidate.body);
          if (identity !== null) {
            expected = identity;
            patchState(store, { data: candidate, error: null });
            return true;
          }
        } else if (expected !== null && config.matches(header, expected)) return true;
        invalidIdentity();
        return false;
      }

      function cancel(): void {
        candidate = null;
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
        enter,
        open,
        reload,
        accept,
        cancel,
        resume,
        /** Connect once during tab construction; the component-scoped store releases the reader on destruction. */
        connect(header: Signal<Header>): void {
          const unregister = config.parent.registerTab({
            loading: store.loading,
            enter,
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
