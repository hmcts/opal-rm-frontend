import { inject } from '@angular/core';
import { createAccountEditorCanDeactivateGuard } from '../../routing/account-editor-can-deactivate.guard';
import { CaseTypeChangeStore } from '../stores/case-type-change.store';

export const caseTypeChangeCanDeactivateGuard = createAccountEditorCanDeactivateGuard(() =>
  inject(CaseTypeChangeStore),
);
