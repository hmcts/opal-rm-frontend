import type { ICasesAccountCommentChangeFormFieldErrors } from '../interfaces/cases-account-comment-change-form-field-errors.interface';

export const CASES_ACCOUNT_COMMENT_CHANGE_FORM_FIELD_ERRORS = {
  comment: { maxlength: { message: 'Comment must be 1,000 characters or fewer', priority: 1 } },
} satisfies ICasesAccountCommentChangeFormFieldErrors;
