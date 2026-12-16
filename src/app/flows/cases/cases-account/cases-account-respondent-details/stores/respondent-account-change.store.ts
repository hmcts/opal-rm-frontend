import { HttpErrorResponse } from '@angular/common/http';
import { DestroyRef, inject } from '@angular/core';
import { toObservable } from '@angular/core/rxjs-interop';
import { patchState, signalStore, withMethods, withState } from '@ngrx/signals';
import { catchError, defaultIfEmpty, defer, filter, finalize, map, of, Subject, take, takeUntil } from 'rxjs';
import type { ICasesRespondentDetailsFormData } from '../../../components/cases-respondent-details-form/interfaces/cases-respondent-details-form-data.interface';
import { OpalMaintenanceService } from '../../../services/opal-maintenance-service/opal-maintenance.service';
import { AccountDetailsReadService, type AccountDetailsReadError } from '../../services/account-details-read.service';
import type { AccountEditorSetupResult } from '../../types/account-editor-setup-result.type';
import type { RespondentAccountChangeEntry } from '../interfaces/respondent-account-change-entry.interface';
import { RespondentAccountChangeMapperService } from '../services/respondent-account-change-mapper.service';

interface ChangeState {
  entry: RespondentAccountChangeEntry | null;
  pending: boolean;
  dirty: boolean;
  phase: 'editing' | 'saved' | 'terminal';
  error: AccountDetailsReadError | null;
  savedAccountId: number | null;
}

const initialState: ChangeState = {
  entry: null,
  pending: false,
  dirty: false,
  phase: 'editing',
  error: null,
  savedAccountId: null,
};

export const RespondentAccountChangeStore = signalStore(
  withState(initialState),
  withMethods((store) => {
    const maintenance = inject(OpalMaintenanceService);
    const reads = inject(AccountDetailsReadService);
    const mapper = inject(RespondentAccountChangeMapperService);
    const pendingChanges = toObservable(store.pending);
    // Cancellation ends the old stream before another entry can publish data.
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
      begin(_accountId: number): void {
        generation++;
        cancel.next();
        patchState(store, initialState);
      },

      initialise(result: AccountEditorSetupResult<RespondentAccountChangeEntry>): void {
        if (result.status === 'ready') patchState(store, { entry: { ...result.entry, key: generation } });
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

      save(form: ICasesRespondentDetailsFormData) {
        return defer(() => {
          const entry = store.entry();
          if (!entry || store.pending() || store.phase() !== 'editing') return of(false);
          const current = generation;
          patchState(store, { pending: true, error: null });
          return defer(() =>
            maintenance.replaceRespondentAccountParty(
              entry.header,
              mapper.toRequest(entry.party.body, form),
              entry.party.etag!,
            ),
          ).pipe(
            defaultIfEmpty(null),
            map((response) => {
              if (!response) {
                patchState(store, { error: reads.takeSharedError() });
                return false;
              }
              patchState(store, { phase: 'saved', dirty: false, savedAccountId: entry.header.respondentAccountId });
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
