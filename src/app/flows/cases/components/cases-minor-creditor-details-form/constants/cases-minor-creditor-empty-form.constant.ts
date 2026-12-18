import { CASES_MINOR_CREDITOR_FIELD_NAMES as F } from './cases-minor-creditor-field-names.constant';
import type { ICasesMinorCreditorFormData } from '../interfaces/cases-minor-creditor-form-data.interface';

export const EMPTY_MINOR_CREDITOR_FORM: Readonly<ICasesMinorCreditorFormData> = {
  [F.creditorType]: null,
  [F.title]: null,
  [F.firstNames]: null,
  [F.lastName]: null,
  [F.organisationName]: null,
  [F.addressLine1]: null,
  [F.addressLine2]: null,
  [F.addressLine3]: null,
  [F.addressLine4]: null,
  [F.addressLine5]: null,
  [F.postalOrZipCode]: null,
  [F.countryId]: null,
  [F.bankType]: null,
  [F.ukNameOnAccount]: null,
  [F.ukSortCode]: null,
  [F.ukAccountNumber]: null,
  [F.ukPaymentReference]: null,
  [F.nonUkNameOnAccount]: null,
  [F.nonUkAccountNumber]: null,
  [F.nonUkPaymentReference]: null,
  [F.nonUkBicSwiftCode]: null,
  [F.nonUkIban]: null,
  [F.nonUkBankName]: null,
  [F.nonUkBranchSortCode]: null,
};
