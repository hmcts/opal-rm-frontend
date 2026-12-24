import { inject } from '@angular/core';
import { AccountNoteAddStore } from '../../stores/account-note-add.store';
import { createAccountEditorCanDeactivateGuard } from './account-editor-can-deactivate.guard';

export const accountNoteAddCanDeactivateGuard = createAccountEditorCanDeactivateGuard(
  () => inject(AccountNoteAddStore).editor,
);
