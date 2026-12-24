import { inject } from '@angular/core';
import { RespondentAccountChangeStore } from '../../cases-account-respondent-details/stores/respondent-account-change.store';
import { createAccountEditorCanDeactivateGuard } from './account-editor-can-deactivate.guard';
export const respondentAccountChangeCanDeactivateGuard = createAccountEditorCanDeactivateGuard(() =>
  inject(RespondentAccountChangeStore),
);
