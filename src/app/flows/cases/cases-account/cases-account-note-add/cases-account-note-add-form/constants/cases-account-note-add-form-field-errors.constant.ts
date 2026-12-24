import type { ICasesAccountNoteAddFormFieldErrors } from '../interfaces/cases-account-note-add-form-field-errors.interface';

export const CASES_ACCOUNT_NOTE_ADD_FORM_FIELD_ERRORS = {
  note: {
    required: { message: 'Add account note or click cancel to return', priority: 1 },
    maxlength: { message: 'Account note must be 1,000 characters or fewer', priority: 2 },
  },
} satisfies ICasesAccountNoteAddFormFieldErrors;
