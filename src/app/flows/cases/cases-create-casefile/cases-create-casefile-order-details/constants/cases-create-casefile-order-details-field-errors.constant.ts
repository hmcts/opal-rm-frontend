import { createCasesError, createCasesMaxLengthError } from '../../../utils/cases-field-errors';
import type { ICasesCreateCasefileOrderDetailsFieldErrors } from '../interfaces/cases-create-casefile-order-details-field-errors.interface';
import { CASES_CREATE_CASEFILE_ORDER_DETAILS_FIELD_NAMES as F } from './cases-create-casefile-order-details-field-names.constant';

const dateErrors = {
  invalidDate: createCasesError('Enter a real date in the format DD/MM/YYYY', 2),
  invalidFutureDate: createCasesError('Date cannot be in the future', 3),
};

export const CASES_CREATE_CASEFILE_ORDER_DETAILS_FIELD_ERRORS = {
  [F.applicationId]: {
    required: createCasesError('Select an application code', 1),
    invalidSelection: createCasesError('Select an application code from the list', 2),
  },
  [F.court]: createCasesMaxLengthError('Court that made the order', 40, 1),
  [F.dateOrderMade]: { required: createCasesError('Enter the date order made', 1), ...dateErrors },
  [F.paymentFrequency]: { required: createCasesError('Select a payment frequency', 1) },
  [F.dateArrearsLastUpdated]: {
    required: createCasesError('Enter the date arrears last updated', 1),
    ...dateErrors,
  },
} satisfies ICasesCreateCasefileOrderDetailsFieldErrors;
