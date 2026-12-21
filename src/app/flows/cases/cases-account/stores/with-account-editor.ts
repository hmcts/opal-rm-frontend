import { HttpErrorResponse, type HttpResponse } from '@angular/common/http';
import { DestroyRef, inject } from '@angular/core';
import { toObservable } from '@angular/core/rxjs-interop';
import { patchState, signalStoreFeature, withMethods, withState } from '@ngrx/signals';
import {
  catchError,
  defaultIfEmpty,
  defer,
  filter,
  finalize,
  map,
  of,
  Subject,
  take,
  takeUntil,
  type Observable,
} from 'rxjs';
import { AccountDetailsReadService } from '../services/account-details-read.service';
import type { AccountEditorSetupResult } from '../types/account-editor-setup-result.type';
import type { AccountEditorState } from '../interfaces/account-editor-state.interface';

export function withAccountEditor<Entry extends { key: number }, Form>(
  configure: () => { write(entry: Entry, form: Form): Observable<HttpResponse<unknown>> },
) {
  const initialState: AccountEditorState<Entry> = {
    entry: null,
    pending: false,
    dirty: false,
    phase: 'editing',
    error: null,
    savedAccountId: null,
  };
  return signalStoreFeature(
    withState(initialState),
    withMethods((store) => {
      const reads = inject(AccountDetailsReadService);
      const config = configure();
      let accountId = 0;
      const pendingChanges = toObservable(store.pending);
      const cancel = new Subject<void>();
      const destroyed = new Subject<void>();
      let generation = 0;
      inject(DestroyRef).onDestroy(() => {
        generation++;
        cancel.next();
        cancel.complete();
        destroyed.next();
        destroyed.complete();
      });

      return {
        begin(id: number): void {
          accountId = id;
          generation++;
          cancel.next();
          patchState(store, initialState);
        },

        initialise(result: AccountEditorSetupResult<Entry>): void {
          if (result.status === 'ready') patchState(store, { entry: { ...result.entry, key: generation } as Entry });
          if (result.status === 'failed') patchState(store, { error: result.error });
          if (result.status === 'unavailable') patchState(store, { phase: 'terminal', dirty: false });
        },

        setDirty(dirty: boolean): void {
          if (store.phase() === 'editing' && !store.pending()) patchState(store, { dirty });
        },

        /** Wait without cancelling or subscribing to the mutation again. */
        whenSaveSettled() {
          return pendingChanges.pipe(
            // A replayed value can predate this Save; check the current signal.
            filter(() => !store.pending()),
            take(1),
          );
        },

        save(form: Form) {
          return defer(() => {
            const entry = store.entry();
            if (!entry || store.pending() || store.phase() !== 'editing') return of(false);
            const current = generation;
            patchState(store, { pending: true, error: null });
            return defer(() => config.write(entry, form)).pipe(
              defaultIfEmpty(null),
              map((response) => {
                if (!response) {
                  patchState(store, { error: reads.takeSharedError() });
                  return false;
                }
                patchState(store, { phase: 'saved', dirty: false, savedAccountId: accountId });
                return true;
              }),
              catchError((error: unknown) => {
                const terminal = error instanceof HttpErrorResponse && error.error?.retriable === false;
                if (terminal) patchState(store, { phase: 'terminal', dirty: false, entry: null });
                else patchState(store, { error: reads.takeSharedError() });
                return of(false);
              }),
              finalize(() => {
                if (current === generation) patchState(store, { pending: false });
              }),
              takeUntil(cancel),
              takeUntil(destroyed),
            );
          });
        },

        close(returningToSavedAccount = false): void {
          generation++;
          cancel.next();
          patchState(store, {
            entry: null,
            pending: false,
            dirty: false,
            error: null,
            savedAccountId: returningToSavedAccount ? store.savedAccountId() : null,
          });
        },

        takeSaved(accountId: number): boolean {
          const matches = store.savedAccountId() === accountId;
          patchState(store, { savedAccountId: null });
          return matches;
        },
      };
    }),
  );
}
