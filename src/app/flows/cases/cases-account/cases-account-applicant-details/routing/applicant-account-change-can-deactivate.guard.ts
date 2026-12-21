import { inject } from '@angular/core';
import { createAccountEditorCanDeactivateGuard } from '../../routing/account-editor-can-deactivate.guard';
import { ApplicantAccountChangeStore } from '../stores/applicant-account-change.store';
export const applicantAccountChangeCanDeactivateGuard = createAccountEditorCanDeactivateGuard(() =>
  inject(ApplicantAccountChangeStore),
);
