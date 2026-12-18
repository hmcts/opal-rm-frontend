import { createCasesError, createCasesMaxLengthError } from '../../../utils/cases-field-errors';
import type { ICasesRespondentDetailsFieldErrors } from '../interfaces/cases-respondent-details-field-errors.interface';

export const CASES_RESPONDENT_DETAILS_FIELD_ERRORS: ICasesRespondentDetailsFieldErrors = {
  create_casefile_respondent_details_title: createCasesMaxLengthError('Title', 20, 2),
  create_casefile_respondent_details_first_names: {
    required: createCasesError('Enter respondent’s first name(s)', 1),
    ...createCasesMaxLengthError('First name(s)', 50, 2),
  },
  create_casefile_respondent_details_last_name: {
    required: createCasesError('Enter respondent’s last name', 1),
    ...createCasesMaxLengthError('Last name', 50, 2),
  },
  create_casefile_respondent_details_alias_first_names_0: {
    required: createCasesError('Enter alias 1 first name(s)', 1),
    ...createCasesMaxLengthError('Alias 1 first name(s)', 40, 2),
  },
  create_casefile_respondent_details_alias_last_name_0: {
    required: createCasesError('Enter alias 1 last name', 1),
    ...createCasesMaxLengthError('Alias 1 last name', 40, 2),
  },
  create_casefile_respondent_details_alias_first_names_1: {
    required: createCasesError('Enter alias 2 first name(s)', 1),
    ...createCasesMaxLengthError('Alias 2 first name(s)', 40, 2),
  },
  create_casefile_respondent_details_alias_last_name_1: {
    required: createCasesError('Enter alias 2 last name', 1),
    ...createCasesMaxLengthError('Alias 2 last name', 40, 2),
  },
  create_casefile_respondent_details_alias_first_names_2: {
    required: createCasesError('Enter alias 3 first name(s)', 1),
    ...createCasesMaxLengthError('Alias 3 first name(s)', 40, 2),
  },
  create_casefile_respondent_details_alias_last_name_2: {
    required: createCasesError('Enter alias 3 last name', 1),
    ...createCasesMaxLengthError('Alias 3 last name', 40, 2),
  },
  create_casefile_respondent_details_alias_first_names_3: {
    required: createCasesError('Enter alias 4 first name(s)', 1),
    ...createCasesMaxLengthError('Alias 4 first name(s)', 40, 2),
  },
  create_casefile_respondent_details_alias_last_name_3: {
    required: createCasesError('Enter alias 4 last name', 1),
    ...createCasesMaxLengthError('Alias 4 last name', 40, 2),
  },
  create_casefile_respondent_details_alias_first_names_4: {
    required: createCasesError('Enter alias 5 first name(s)', 1),
    ...createCasesMaxLengthError('Alias 5 first name(s)', 40, 2),
  },
  create_casefile_respondent_details_alias_last_name_4: {
    required: createCasesError('Enter alias 5 last name', 1),
    ...createCasesMaxLengthError('Alias 5 last name', 40, 2),
  },
  create_casefile_respondent_details_date_of_birth: {
    invalidDateFormat: createCasesError('Enter date of birth in the format DD/MM/YYYY', 1),
    invalidDate: createCasesError('Enter a valid date of birth', 1),
    invalidDateOfBirth: createCasesError('Date must be in the past', 1),
  },
  create_casefile_respondent_details_national_insurance_number: {
    nationalInsuranceNumberPattern: createCasesError('Enter a National Insurance number in the format AANNNNNNA', 1),
  },
  create_casefile_respondent_details_other_personal_information: createCasesMaxLengthError(
    'Other personal information',
    200,
    2,
  ),
  create_casefile_respondent_details_main_email_address: {
    emailPattern: createCasesError('Enter an email address in the correct format, like name@example.com', 1),
    ...createCasesMaxLengthError('Main email address', 76, 2),
  },
  create_casefile_respondent_details_other_email_address: {
    emailPattern: createCasesError('Enter an email address in the correct format, like name@example.com', 1),
    ...createCasesMaxLengthError('Other email address', 76, 2),
  },
  create_casefile_respondent_details_main_telephone_number: createCasesMaxLengthError('Main telephone number', 35, 2),
  create_casefile_respondent_details_other_telephone_number: createCasesMaxLengthError('Other telephone number', 35, 2),
  create_casefile_respondent_details_address_line_1: {
    required: createCasesError('Enter an address', 1),
    ...createCasesMaxLengthError('Address line 1', 30, 2),
  },
  create_casefile_respondent_details_address_line_2: createCasesMaxLengthError('Address line 2', 30, 2),
  create_casefile_respondent_details_address_line_3: createCasesMaxLengthError('Address line 3', 30, 2),
  create_casefile_respondent_details_address_line_4: createCasesMaxLengthError('Address line 4', 30, 2),
  create_casefile_respondent_details_address_line_5: createCasesMaxLengthError('Address line 5', 30, 2),
  create_casefile_respondent_details_postal_or_zip_code: createCasesMaxLengthError('Postal or zip code', 10, 2),
  create_casefile_respondent_details_country_id: {
    required: createCasesError('Select a country', 1),
  },
  create_casefile_respondent_details_third_party_name_or_organisation: {
    required: createCasesError('Enter name or organisation', 1),
    ...createCasesMaxLengthError('Name or organisation', 40, 2),
  },
  create_casefile_respondent_details_third_party_relationship: {
    required: createCasesError('Enter relationship to the respondent', 1),
    ...createCasesMaxLengthError('Relationship to the respondent', 40, 2),
  },
  create_casefile_respondent_details_third_party_reference: createCasesMaxLengthError('Reference', 40, 2),
  create_casefile_respondent_details_third_party_address_line_1: {
    required: createCasesError('Enter an address', 1),
    ...createCasesMaxLengthError('Address line 1', 30, 2),
  },
  create_casefile_respondent_details_third_party_address_line_2: createCasesMaxLengthError('Address line 2', 30, 2),
  create_casefile_respondent_details_third_party_address_line_3: createCasesMaxLengthError('Address line 3', 30, 2),
  create_casefile_respondent_details_third_party_address_line_4: createCasesMaxLengthError('Address line 4', 30, 2),
  create_casefile_respondent_details_third_party_address_line_5: createCasesMaxLengthError('Address line 5', 30, 2),
  create_casefile_respondent_details_third_party_postal_or_zip_code: createCasesMaxLengthError(
    'Postal or zip code',
    10,
    2,
  ),
  create_casefile_respondent_details_third_party_country_id: {
    required: createCasesError('Select a country', 1),
  },
  create_casefile_respondent_details_employer_name: {
    required: createCasesError('Enter employer name', 1),
    ...createCasesMaxLengthError('Employer name', 50, 2),
  },
  create_casefile_respondent_details_employee_reference: createCasesMaxLengthError('Employee reference', 20, 2),
  create_casefile_respondent_details_employer_email_address: {
    emailPattern: createCasesError('Enter an email address in the correct format, like name@example.com', 1),
    ...createCasesMaxLengthError('Employer email address', 76, 2),
  },
  create_casefile_respondent_details_employer_telephone_number: createCasesMaxLengthError(
    'Employer telephone number',
    35,
    2,
  ),
  create_casefile_respondent_details_employer_address_line_1: {
    required: createCasesError('Enter employer address', 1),
    ...createCasesMaxLengthError('Address line 1', 30, 2),
  },
  create_casefile_respondent_details_employer_address_line_2: createCasesMaxLengthError('Address line 2', 30, 2),
  create_casefile_respondent_details_employer_address_line_3: createCasesMaxLengthError('Address line 3', 30, 2),
  create_casefile_respondent_details_employer_address_line_4: createCasesMaxLengthError('Address line 4', 30, 2),
  create_casefile_respondent_details_employer_address_line_5: createCasesMaxLengthError('Address line 5', 30, 2),
  create_casefile_respondent_details_employer_postal_or_zip_code: createCasesMaxLengthError(
    'Postal or zip code',
    10,
    2,
  ),
  create_casefile_respondent_details_employer_country_id: {
    required: createCasesError('Select a country', 1),
  },
  create_casefile_respondent_details_restricted_information_reason: {
    required: createCasesError('Enter a reason why the respondent’s personal information should not be shared', 1),
    ...createCasesMaxLengthError('Reason', 250, 2),
  },
};
