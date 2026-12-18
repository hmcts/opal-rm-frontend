import { inject } from '@angular/core';
import { createAccountEditorCanDeactivateGuard } from '../../routing/account-editor-can-deactivate.guard';
import { MinorCreditorAccountChangeStore } from '../stores/minor-creditor-account-change.store';

export const minorCreditorAccountChangeCanDeactivateGuard = createAccountEditorCanDeactivateGuard(() =>
  inject(MinorCreditorAccountChangeStore),
);
