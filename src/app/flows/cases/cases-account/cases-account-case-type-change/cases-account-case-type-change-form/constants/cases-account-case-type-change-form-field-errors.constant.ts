import type { ICasesAccountCaseTypeChangeFormFieldErrors } from '../interfaces/cases-account-case-type-change-form-field-errors.interface';

export const CASES_ACCOUNT_CASE_TYPE_CHANGE_FORM_FIELD_ERRORS = {
  caseType: { required: { message: 'Select case type', priority: 1 } },
} satisfies ICasesAccountCaseTypeChangeFormFieldErrors;
