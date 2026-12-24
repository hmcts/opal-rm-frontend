import { OpalMaintenanceService } from '../../../services/opal-maintenance-service/opal-maintenance.service';
import type { AccountEditorFacade } from '../interfaces/account-editor-facade.interface';
import type { AccountNoteAddEntry } from '../interfaces/account-note-add-entry.interface';
import { createAccountAdmission } from '../routing/account-change-context';
import { ACCOUNT_NOTE_CONFIG, prepareAccountNote } from '../routing/resolvers/account-note-add.resolver';
import { AccountDetailsReadService, type AccountDetailsReadError } from '../services/account-details-read.service';
import type { AccountNoteAction } from '../types/account-note-action.type';
import { withAccountEditor } from './with-account-editor';
import { computed, DestroyRef, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { GlobalStore } from '@hmcts/opal-frontend-common/stores/global';
import { patchState, signalStore, withProps, withState } from '@ngrx/signals';
import { catchError, defer, EMPTY, map, of, Subject, switchMap, take, takeUntil, tap } from 'rxjs';

interface NoteWrite {
  context: AccountNoteAddEntry;
  text: string;
  conflict: boolean;
}
interface NoteRecovery {
  refreshing: boolean;
  stale: boolean;
  _updated: AccountNoteAddEntry | null;
}

const initialRecovery: NoteRecovery = { refreshing: false, stale: false, _updated: null };

export const AccountNoteAddStore = signalStore(
  withAccountEditor<AccountNoteAddEntry, NoteWrite>(() => {
    const maintenance = inject(OpalMaintenanceService);
    const global = inject(GlobalStore);
    return {
      write: (_entry, note) => {
        const previous = global.bannerError();
        return maintenance.addAccountNote(note.context, note.text).pipe(
          tap({
            // Common UI completes a recoverable 409 without a response, after setting the banner.
            complete: () => {
              const banner = global.bannerError();
              note.conflict = banner.error === true && banner !== previous;
            },
          }),
        );
      },
    };
  }),
  withState(initialRecovery),
  withProps((store) => {
    const config = inject(ACCOUNT_NOTE_CONFIG);
    const router = inject(Router);
    const reads = inject(AccountDetailsReadService);
    const admit = createAccountAdmission(config);
    const destroy = inject(DestroyRef);
    const stop = new Subject<void>();
    let conflict: AccountDetailsReadError | null = null;
    // Keep the keyed form mounted even if the current caption or write version changes.
    const context = computed(() => store.entry() && (store._updated() ?? store.entry()));

    function clearRecovery() {
      stop.next();
      conflict = null;
      patchState(store, initialRecovery);
    }
    function close(returning = false) {
      clearRecovery();
      store.close(returning);
    }
    function recover(current: AccountNoteAddEntry) {
      patchState(store, { error: null, refreshing: true });
      return admit(current.accountId).pipe(
        take(1),
        map((result) => {
          if (result.status === 'denied' || result.status === 'unavailable') {
            close();
            if (result.status === 'denied') {
              const origin = { returnTab: current.returnTab };
              void router.navigateByUrl(result.target, result.local ? { state: origin, info: origin } : undefined);
            }
            return false;
          }
          if (result.status === 'failed') {
            patchState(store, { error: result.error, stale: true, refreshing: false });
            return false;
          }
          const refreshed = prepareAccountNote(config, current.accountId, result.value, current.returnTab);
          patchState(store, {
            _updated: { ...refreshed, key: current.key },
            stale: false,
            refreshing: false,
            error: conflict,
          });
          return false;
        }),
        catchError(() => {
          patchState(store, { error: reads.takeSharedError(), stale: true, refreshing: false });
          return of(false);
        }),
        takeUntil(stop),
        takeUntilDestroyed(destroy),
      );
    }

    const editor: AccountEditorFacade<AccountNoteAddEntry, AccountNoteAction> = {
      entry: store.entry,
      pending: store.pending,
      dirty: store.dirty,
      phase: store.phase,
      error: store.error,
      begin(id) {
        clearRecovery();
        store.begin(id);
      },
      initialise: store.initialise,
      setDirty: store.setDirty,
      whenSaveSettled: store.whenSaveSettled,
      close,
      takeSaved: store.takeSaved,
      save: (action) =>
        defer(() => {
          const current = context();
          if (!current || store.pending() || store.refreshing() || store.phase() !== 'editing') return EMPTY;
          if (action.kind === 'refresh') return store.stale() ? recover(current) : EMPTY;
          if (store.stale()) return EMPTY;
          const write = { context: current, text: action.text, conflict: false };
          return store.save(write).pipe(
            switchMap((saved) => {
              if (!write.conflict) return of(saved);
              // Keep the original problem across the Header read, including a failed read and manual Refresh.
              conflict = store.error();
              return recover(current);
            }),
          );
        }),
    };
    return { editor, context };
  }),
);
