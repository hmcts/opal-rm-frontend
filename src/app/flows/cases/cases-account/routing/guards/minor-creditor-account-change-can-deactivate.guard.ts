import { inject } from '@angular/core';
import { createAccountEditorCanDeactivateGuard } from './account-editor-can-deactivate.guard';
import { MinorCreditorAccountChangeStore } from '../../cases-account-minor-creditor-details/stores/minor-creditor-account-change.store';

export const minorCreditorAccountChangeCanDeactivateGuard = createAccountEditorCanDeactivateGuard(() =>
  inject(MinorCreditorAccountChangeStore),
);
