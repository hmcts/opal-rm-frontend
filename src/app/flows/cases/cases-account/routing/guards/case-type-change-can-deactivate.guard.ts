import { inject } from '@angular/core';
import { createAccountEditorCanDeactivateGuard } from './account-editor-can-deactivate.guard';
import { CaseTypeChangeStore } from '../../cases-account-respondent-details/stores/case-type-change.store';

export const caseTypeChangeCanDeactivateGuard = createAccountEditorCanDeactivateGuard(() =>
  inject(CaseTypeChangeStore),
);
