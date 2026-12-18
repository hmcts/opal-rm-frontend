import { createCasesError, createCasesMaxLengthError } from '../../../utils/cases-field-errors';
import type { ICasesCentralAuthorityFieldErrors } from '../interfaces/cases-central-authority-field-errors.interface';
import { CASES_CENTRAL_AUTHORITY_FIELD_NAMES } from './cases-central-authority-field-names.constant';

export const CASES_CENTRAL_AUTHORITY_FIELD_ERRORS = {
  [CASES_CENTRAL_AUTHORITY_FIELD_NAMES.remoReference]: createCasesMaxLengthError('REMO reference', 20, 1),
  [CASES_CENTRAL_AUTHORITY_FIELD_NAMES.centralAuthorityReference]: createCasesMaxLengthError(
    'Central authority reference',
    50,
    1,
  ),
  [CASES_CENTRAL_AUTHORITY_FIELD_NAMES.majorCreditorId]: {
    invalidSelection: createCasesError('Select a current central authority or remove the selection', 1),
  },
} satisfies ICasesCentralAuthorityFieldErrors;
