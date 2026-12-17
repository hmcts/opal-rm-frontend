import { inject } from '@angular/core';
import { AuthorityChangeStore } from '../stores/authority-change.store';
import { createAccountEditorCanDeactivateGuard } from '../../routing/account-editor-can-deactivate.guard';
export const authorityChangeCanDeactivateGuard = createAccountEditorCanDeactivateGuard(() =>
  inject(AuthorityChangeStore),
);
