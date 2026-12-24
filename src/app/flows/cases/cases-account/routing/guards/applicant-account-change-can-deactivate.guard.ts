import { inject } from '@angular/core';
import { createAccountEditorCanDeactivateGuard } from './account-editor-can-deactivate.guard';
import { ApplicantAccountChangeStore } from '../../cases-account-applicant-details/stores/applicant-account-change.store';
export const applicantAccountChangeCanDeactivateGuard = createAccountEditorCanDeactivateGuard(() =>
  inject(ApplicantAccountChangeStore),
);
