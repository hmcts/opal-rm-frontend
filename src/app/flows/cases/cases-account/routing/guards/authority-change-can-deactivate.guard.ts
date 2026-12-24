import { inject } from '@angular/core';
import { AuthorityChangeStore } from '../../cases-account-respondent-details/stores/authority-change.store';
import { createAccountEditorCanDeactivateGuard } from './account-editor-can-deactivate.guard';
export const authorityChangeCanDeactivateGuard = createAccountEditorCanDeactivateGuard(() =>
  inject(AuthorityChangeStore),
);
