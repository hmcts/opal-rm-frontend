import type { IAbstractFormBaseFieldErrors } from '@hmcts/opal-frontend-common/components/abstract/abstract-form-base/interfaces';
import { createCasesError } from './cases-field-errors';
export function casesApplicantAccountFieldErrors<T extends IAbstractFormBaseFieldErrors>(
  errors: T,
  accountNumberField: string,
): T {
  return {
    ...errors,
    [accountNumberField]: {
      ...errors[accountNumberField],
      nonUkAccountNumberPattern: createCasesError('Account number must only contain numbers', 2),
    },
  };
}
