import type { Signal } from '@angular/core';
import type { Observable } from 'rxjs';
import type { AccountEditorState } from './account-editor-state.interface';
import type { AccountEditorSetupResult } from '../types/account-editor-setup-result.type';
export interface AccountEditorFacade<Entry, Form> {
  entry: Signal<Entry | null>;
  pending: Signal<boolean>;
  dirty: Signal<boolean>;
  phase: Signal<AccountEditorState<Entry>['phase']>;
  error: Signal<AccountEditorState<Entry>['error']>;
  begin(id: number): void;
  initialise(result: AccountEditorSetupResult<Entry>): void;
  setDirty(dirty: boolean): void;
  whenSaveSettled(): Observable<unknown>;
  save(form: Form): Observable<boolean>;
  close(returning?: boolean): void;
  takeSaved(id: number): boolean;
}
