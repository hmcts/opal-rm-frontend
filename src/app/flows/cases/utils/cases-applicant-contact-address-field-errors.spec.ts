import { describe, expect, expectTypeOf, it } from 'vitest';
import { CASES_APPLICANT_INDIVIDUAL_FIELD_NAMES } from '../components/cases-applicant-individual-form/constants/cases-applicant-individual-field-names.constant';
import { CASES_APPLICANT_ORGANISATION_FIELD_NAMES } from '../components/cases-applicant-organisation-form/constants/cases-applicant-organisation-field-names.constant';
import { CASES_APPLICANT_FIELD_ERRORS } from '../constants/cases-applicant-field-errors.constant';
import {
  CASES_APPLICANT_CONTACT_ADDRESS_ERROR_KEYS,
  createCasesApplicantContactAddressFieldErrors,
  type CasesApplicantContactAddressErrorKey,
} from './cases-applicant-contact-address-field-errors';

describe('createCasesApplicantContactAddressFieldErrors', () => {
  type ContactAndAddressFieldError =
    (typeof CASES_APPLICANT_FIELD_ERRORS.contactAndAddress)[CasesApplicantContactAddressErrorKey];

  const applicantContactAddressFieldNames = [
    CASES_APPLICANT_INDIVIDUAL_FIELD_NAMES,
    CASES_APPLICANT_ORGANISATION_FIELD_NAMES,
  ] as const;

  it('returns the shared contact and address field-error type for canonical Applicant keys', () => {
    expectTypeOf(createCasesApplicantContactAddressFieldErrors(CASES_APPLICANT_INDIVIDUAL_FIELD_NAMES)).toEqualTypeOf<
      Record<
        (typeof CASES_APPLICANT_INDIVIDUAL_FIELD_NAMES)[CasesApplicantContactAddressErrorKey],
        ContactAndAddressFieldError
      >
    >();
  });

  it.each(applicantContactAddressFieldNames)(
    'projects shared contact and address errors using the supplied canonical field names',
    (fieldNames) => {
      const fieldErrors = createCasesApplicantContactAddressFieldErrors(fieldNames);

      expect(CASES_APPLICANT_CONTACT_ADDRESS_ERROR_KEYS).toEqual([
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
      ]);
      expect(Object.keys(fieldErrors)).toEqual(
        CASES_APPLICANT_CONTACT_ADDRESS_ERROR_KEYS.map((fieldName) => fieldNames[fieldName]),
      );

      for (const fieldName of CASES_APPLICANT_CONTACT_ADDRESS_ERROR_KEYS) {
        expect(fieldErrors[fieldNames[fieldName]]).toBeDefined();
        expect(fieldErrors[fieldNames[fieldName]]).toBe(CASES_APPLICANT_FIELD_ERRORS.contactAndAddress[fieldName]);
      }
    },
  );
});
