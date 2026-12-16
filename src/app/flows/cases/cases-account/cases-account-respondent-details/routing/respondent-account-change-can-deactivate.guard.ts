import { inject } from '@angular/core';
import { RespondentAccountChangeStore } from '../stores/respondent-account-change.store';
import { createAccountEditorCanDeactivateGuard } from '../../routing/account-editor-can-deactivate.guard';
export const respondentAccountChangeCanDeactivateGuard = createAccountEditorCanDeactivateGuard(() =>
  inject(RespondentAccountChangeStore),
);
