import { CASES_APPLICANT_FIELD_ERRORS } from '../constants/cases-applicant-field-errors.constant';

export const CASES_APPLICANT_CONTACT_ADDRESS_ERROR_KEYS = [
  'mainEmailAddress',
  'otherEmailAddress',
  'mainTelephoneNumber',
  'otherTelephoneNumber',
  'addressLine1',
  'addressLine2',
  'addressLine3',
  'addressLine4',
  'addressLine5',
  'postalOrZipCode',
  'countryId',
] as const;

export type CasesApplicantContactAddressErrorKey = (typeof CASES_APPLICANT_CONTACT_ADDRESS_ERROR_KEYS)[number];

type CasesCreateCasefileApplicantContactAddressFieldError =
  (typeof CASES_APPLICANT_FIELD_ERRORS.contactAndAddress)[CasesApplicantContactAddressErrorKey];

export const createCasesApplicantContactAddressFieldErrors = <
  TFieldNames extends Record<CasesApplicantContactAddressErrorKey, string>,
>(
  fieldNames: TFieldNames,
): Record<TFieldNames[CasesApplicantContactAddressErrorKey], CasesCreateCasefileApplicantContactAddressFieldError> => {
  const fieldErrors = {} as Record<
    TFieldNames[CasesApplicantContactAddressErrorKey],
    CasesCreateCasefileApplicantContactAddressFieldError
  >;

  for (const fieldName of CASES_APPLICANT_CONTACT_ADDRESS_ERROR_KEYS) {
    const canonicalFieldName = fieldNames[fieldName] as TFieldNames[CasesApplicantContactAddressErrorKey];
    fieldErrors[canonicalFieldName] = CASES_APPLICANT_FIELD_ERRORS.contactAndAddress[fieldName];
  }

  return fieldErrors;
};
