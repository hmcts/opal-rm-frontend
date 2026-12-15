import { CASES_CREATE_CASEFILE_APPLICANT_INDIVIDUAL_FIELD_NAMES } from '../cases-create-casefile-applicant-individual/constants/cases-create-casefile-applicant-individual-field-names.constant';
import { CASES_CREATE_CASEFILE_APPLICANT_ORGANISATION_FIELD_NAMES } from '../cases-create-casefile-applicant-organisation/constants/cases-create-casefile-applicant-organisation-field-names.constant';
import { mapCasesCreateCasefileApplicantBankFieldNames } from './cases-create-casefile-applicant-bank-field-names';

describe('Applicant bank field names', () => {
  it.each([
    ['individual', CASES_CREATE_CASEFILE_APPLICANT_INDIVIDUAL_FIELD_NAMES],
    ['organisation', CASES_CREATE_CASEFILE_APPLICANT_ORGANISATION_FIELD_NAMES],
  ] as const)('preserves every canonical bank field identifier for the %s form', (kind, fields) => {
    const prefix = `create_casefile_applicant_${kind}`;

    expect(mapCasesCreateCasefileApplicantBankFieldNames(fields)).toEqual({
      bankType: `${prefix}_bank_type`,
      ukNameOnAccount: `${prefix}_uk_bank_name_on_account`,
      ukSortCode: `${prefix}_uk_bank_sort_code`,
      ukAccountNumber: `${prefix}_uk_bank_account_number`,
      ukPaymentReference: `${prefix}_uk_bank_payment_reference`,
      nonUkNameOnAccount: `${prefix}_non_uk_bank_name_on_account`,
      nonUkAccountNumber: `${prefix}_non_uk_bank_account_number`,
      nonUkPaymentReference: `${prefix}_non_uk_bank_payment_reference`,
      nonUkBicSwiftCode: `${prefix}_non_uk_bank_bic_swift_code`,
      nonUkIban: `${prefix}_non_uk_bank_iban`,
      nonUkBankName: `${prefix}_non_uk_bank_name`,
      nonUkBranchSortCode: `${prefix}_non_uk_bank_branch_sort_code`,
    });
  });
});
