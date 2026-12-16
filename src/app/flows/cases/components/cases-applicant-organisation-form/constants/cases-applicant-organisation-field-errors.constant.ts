import { createCasesError, createCasesMaxLengthError } from '../../../utils/cases-field-errors';
import { createCasesApplicantContactAddressFieldErrors } from '../../../utils/cases-applicant-contact-address-field-errors';
import { CASES_APPLICANT_FIELD_ERRORS } from '../../../constants/cases-applicant-field-errors.constant';
import type { ICasesApplicantOrganisationFieldErrors } from '../interfaces/cases-applicant-organisation-field-errors.interface';
import { CASES_APPLICANT_ORGANISATION_FIELD_NAMES as FIELD_NAMES } from './cases-applicant-organisation-field-names.constant';

export const CASES_APPLICANT_ORGANISATION_FIELD_ERRORS: ICasesApplicantOrganisationFieldErrors = {
  create_casefile_applicant_organisation_name: {
    required: createCasesError('Enter organisation name', 1),
    ...createCasesMaxLengthError('Organisation name', 80, 3),
  },
  create_casefile_applicant_organisation_foreign_authority_reference: {
    required: createCasesError('Enter a foreign authority reference number', 1),
    pattern: createCasesError('Foreign authority reference must contain letters and numbers only', 2),
    ...createCasesMaxLengthError('Foreign authority reference', 40, 3),
  },
  ...createCasesApplicantContactAddressFieldErrors(FIELD_NAMES),
  create_casefile_applicant_organisation_bank_type: CASES_APPLICANT_FIELD_ERRORS.bank.bankType,
  create_casefile_applicant_organisation_uk_bank_name_on_account: CASES_APPLICANT_FIELD_ERRORS.bank.ukBankNameOnAccount,
  create_casefile_applicant_organisation_uk_bank_sort_code: CASES_APPLICANT_FIELD_ERRORS.bank.ukBankSortCode,
  create_casefile_applicant_organisation_uk_bank_account_number: CASES_APPLICANT_FIELD_ERRORS.bank.ukBankAccountNumber,
  create_casefile_applicant_organisation_uk_bank_payment_reference:
    CASES_APPLICANT_FIELD_ERRORS.bank.ukBankPaymentReference,
  create_casefile_applicant_organisation_non_uk_bank_name_on_account:
    CASES_APPLICANT_FIELD_ERRORS.bank.nonUkBankNameOnAccount,
  create_casefile_applicant_organisation_non_uk_bank_bic_swift_code:
    CASES_APPLICANT_FIELD_ERRORS.bank.nonUkBankBicSwiftCode,
  create_casefile_applicant_organisation_non_uk_bank_iban: CASES_APPLICANT_FIELD_ERRORS.bank.nonUkBankIban,
  create_casefile_applicant_organisation_non_uk_bank_payment_reference:
    CASES_APPLICANT_FIELD_ERRORS.bank.nonUkBankPaymentReference,
  create_casefile_applicant_organisation_non_uk_bank_name: CASES_APPLICANT_FIELD_ERRORS.bank.nonUkBankName,
  create_casefile_applicant_organisation_non_uk_bank_branch_sort_code:
    CASES_APPLICANT_FIELD_ERRORS.bank.nonUkBankBranchSortCode,
  create_casefile_applicant_organisation_non_uk_bank_account_number:
    CASES_APPLICANT_FIELD_ERRORS.bank.nonUkBankAccountNumber,
};
