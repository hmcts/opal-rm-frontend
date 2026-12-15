import { createCasesError, createCasesMaxLengthError } from '../../../utils/cases-field-errors';
import { createCasesCreateCasefileApplicantContactAddressFieldErrors } from '../../utils/cases-create-casefile-applicant-contact-address-field-errors';
import { CASES_CREATE_CASEFILE_APPLICANT_FIELD_ERRORS } from '../../constants/cases-create-casefile-applicant-field-errors.constant';
import type { ICasesCreateCasefileApplicantIndividualFieldErrors } from '../interfaces/cases-create-casefile-applicant-individual-field-errors.interface';
import { CASES_CREATE_CASEFILE_APPLICANT_INDIVIDUAL_FIELD_NAMES as FIELD_NAMES } from './cases-create-casefile-applicant-individual-field-names.constant';

const aliasFieldErrors = {
  requiredFirstNames: createCasesError('Enter alias first name(s)', 1),
  requiredLastName: createCasesError('Enter alias last name', 1),
  firstNamesMaxLength: createCasesMaxLengthError('Alias first name(s)', 40, 3).maxlength,
  lastNameMaxLength: createCasesMaxLengthError('Alias last name', 40, 3).maxlength,
};

export const CASES_CREATE_CASEFILE_APPLICANT_INDIVIDUAL_FIELD_ERRORS: ICasesCreateCasefileApplicantIndividualFieldErrors =
  {
    create_casefile_applicant_individual_title: createCasesMaxLengthError('Title', 20, 1),
    create_casefile_applicant_individual_first_names: {
      required: createCasesError('Enter applicant’s first name(s)', 1),
      ...createCasesMaxLengthError('First name(s)', 50, 3),
    },
    create_casefile_applicant_individual_last_name: {
      required: createCasesError('Enter applicant’s last name', 1),
      ...createCasesMaxLengthError('Last name', 50, 3),
    },
    create_casefile_applicant_individual_alias_first_names_0: {
      required: aliasFieldErrors.requiredFirstNames,
      maxlength: aliasFieldErrors.firstNamesMaxLength,
    },
    create_casefile_applicant_individual_alias_last_name_0: {
      required: aliasFieldErrors.requiredLastName,
      maxlength: aliasFieldErrors.lastNameMaxLength,
    },
    create_casefile_applicant_individual_alias_first_names_1: {
      required: aliasFieldErrors.requiredFirstNames,
      maxlength: aliasFieldErrors.firstNamesMaxLength,
    },
    create_casefile_applicant_individual_alias_last_name_1: {
      required: aliasFieldErrors.requiredLastName,
      maxlength: aliasFieldErrors.lastNameMaxLength,
    },
    create_casefile_applicant_individual_alias_first_names_2: {
      required: aliasFieldErrors.requiredFirstNames,
      maxlength: aliasFieldErrors.firstNamesMaxLength,
    },
    create_casefile_applicant_individual_alias_last_name_2: {
      required: aliasFieldErrors.requiredLastName,
      maxlength: aliasFieldErrors.lastNameMaxLength,
    },
    create_casefile_applicant_individual_alias_first_names_3: {
      required: aliasFieldErrors.requiredFirstNames,
      maxlength: aliasFieldErrors.firstNamesMaxLength,
    },
    create_casefile_applicant_individual_alias_last_name_3: {
      required: aliasFieldErrors.requiredLastName,
      maxlength: aliasFieldErrors.lastNameMaxLength,
    },
    create_casefile_applicant_individual_alias_first_names_4: {
      required: aliasFieldErrors.requiredFirstNames,
      maxlength: aliasFieldErrors.firstNamesMaxLength,
    },
    create_casefile_applicant_individual_alias_last_name_4: {
      required: aliasFieldErrors.requiredLastName,
      maxlength: aliasFieldErrors.lastNameMaxLength,
    },
    create_casefile_applicant_individual_date_of_birth: {
      invalidDateFormat: createCasesError('Enter date of birth in the format DD/MM/YYYY', 2),
      invalidDate: createCasesError('Enter a valid date of birth', 2),
      invalidDateOfBirth: createCasesError('Date must be in the past', 2),
    },
    ...createCasesCreateCasefileApplicantContactAddressFieldErrors(FIELD_NAMES),
    create_casefile_applicant_individual_third_party_name_or_organisation: {
      required: createCasesError('Enter name or organisation', 1),
      ...createCasesMaxLengthError('Name or organisation', 40, 3),
    },
    create_casefile_applicant_individual_third_party_relationship: {
      required: createCasesError('Enter relationship to the applicant', 1),
      ...createCasesMaxLengthError('Relationship to the applicant', 40, 3),
    },
    create_casefile_applicant_individual_third_party_reference: createCasesMaxLengthError('Reference', 40, 1),
    create_casefile_applicant_individual_third_party_address_line_1: {
      required: createCasesError('Enter an address', 1),
      ...createCasesMaxLengthError('Address line 1', 30, 3),
    },
    create_casefile_applicant_individual_third_party_address_line_2: createCasesMaxLengthError('Address line 2', 30, 1),
    create_casefile_applicant_individual_third_party_address_line_3: createCasesMaxLengthError('Address line 3', 30, 1),
    create_casefile_applicant_individual_third_party_address_line_4: createCasesMaxLengthError('Address line 4', 30, 1),
    create_casefile_applicant_individual_third_party_address_line_5: createCasesMaxLengthError('Address line 5', 30, 1),
    create_casefile_applicant_individual_third_party_postal_or_zip_code: createCasesMaxLengthError(
      'Postal or zip code',
      10,
      1,
    ),
    create_casefile_applicant_individual_third_party_country_id: {
      required: createCasesError('Select a country', 1),
    },
    [FIELD_NAMES.bankType]: CASES_CREATE_CASEFILE_APPLICANT_FIELD_ERRORS.bank.bankType,
    [FIELD_NAMES.ukBankNameOnAccount]: CASES_CREATE_CASEFILE_APPLICANT_FIELD_ERRORS.bank.ukBankNameOnAccount,
    [FIELD_NAMES.ukBankSortCode]: CASES_CREATE_CASEFILE_APPLICANT_FIELD_ERRORS.bank.ukBankSortCode,
    [FIELD_NAMES.ukBankAccountNumber]: CASES_CREATE_CASEFILE_APPLICANT_FIELD_ERRORS.bank.ukBankAccountNumber,
    [FIELD_NAMES.ukBankPaymentReference]: CASES_CREATE_CASEFILE_APPLICANT_FIELD_ERRORS.bank.ukBankPaymentReference,
    [FIELD_NAMES.nonUkBankPaymentReference]:
      CASES_CREATE_CASEFILE_APPLICANT_FIELD_ERRORS.bank.nonUkBankPaymentReference,
    [FIELD_NAMES.nonUkBankNameOnAccount]: CASES_CREATE_CASEFILE_APPLICANT_FIELD_ERRORS.bank.nonUkBankNameOnAccount,
    [FIELD_NAMES.nonUkBankAccountNumber]: CASES_CREATE_CASEFILE_APPLICANT_FIELD_ERRORS.bank.nonUkBankAccountNumber,
    [FIELD_NAMES.nonUkBankBicSwiftCode]: CASES_CREATE_CASEFILE_APPLICANT_FIELD_ERRORS.bank.nonUkBankBicSwiftCode,
    [FIELD_NAMES.nonUkBankIban]: CASES_CREATE_CASEFILE_APPLICANT_FIELD_ERRORS.bank.nonUkBankIban,
    [FIELD_NAMES.nonUkBankName]: CASES_CREATE_CASEFILE_APPLICANT_FIELD_ERRORS.bank.nonUkBankName,
    [FIELD_NAMES.nonUkBankBranchSortCode]: CASES_CREATE_CASEFILE_APPLICANT_FIELD_ERRORS.bank.nonUkBankBranchSortCode,
    create_casefile_applicant_individual_restricted_information_reason: {
      required: createCasesError('Enter a reason', 1),
      ...createCasesMaxLengthError('Reason', 250, 3),
    },
  };
