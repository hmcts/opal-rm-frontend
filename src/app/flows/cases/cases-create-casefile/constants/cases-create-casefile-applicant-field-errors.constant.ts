import { createCasesError, createCasesMaxLengthError } from '../../utils/cases-field-errors';

export const CASES_CREATE_CASEFILE_APPLICANT_FIELD_ERRORS = {
  contactAndAddress: {
    mainEmailAddress: {
      emailPattern: createCasesError('Enter an email address in the correct format, like name@example.com', 2),
      ...createCasesMaxLengthError('Main email address', 76, 3),
    },
    otherEmailAddress: {
      emailPattern: createCasesError('Enter an email address in the correct format, like name@example.com', 2),
      ...createCasesMaxLengthError('Other email address', 76, 3),
    },
    mainTelephoneNumber: createCasesMaxLengthError('Main telephone number', 35, 1),
    otherTelephoneNumber: createCasesMaxLengthError('Other telephone number', 35, 1),
    addressLine1: {
      required: createCasesError('Enter an address', 1),
      ...createCasesMaxLengthError('Address line 1', 30, 3),
    },
    addressLine2: createCasesMaxLengthError('Address line 2', 30, 1),
    addressLine3: createCasesMaxLengthError('Address line 3', 30, 1),
    addressLine4: createCasesMaxLengthError('Address line 4', 30, 1),
    addressLine5: createCasesMaxLengthError('Address line 5', 30, 1),
    postalOrZipCode: createCasesMaxLengthError('Postal or zip code', 10, 1),
    countryId: {
      required: createCasesError('Select a country', 1),
    },
  },
  bank: {
    bankType: {
      required: createCasesError('Select an option', 1),
    },
    ukBankNameOnAccount: {
      required: createCasesError('Enter name on account', 1),
      ...createCasesMaxLengthError('Name on account', 18, 3),
    },
    ukBankSortCode: {
      required: createCasesError('Enter sort code', 1),
      ukSortCodePattern: createCasesError('Enter correct sort code', 2),
      ukSortCodeLength: createCasesError('Sort code must only contain 6 numbers', 3),
    },
    ukBankAccountNumber: {
      required: createCasesError('Enter account number', 1),
      ukAccountNumberPattern: createCasesError('Account number must only contain numbers', 2),
      ukAccountNumberLength: createCasesError('Account number must be between 6 and 8 numbers', 3),
    },
    ukBankPaymentReference: {
      required: createCasesError('Enter UK bank account payment reference', 1),
      ...createCasesMaxLengthError('Payment reference', 18, 3),
    },
    nonUkBankPaymentReference: {
      required: createCasesError('Enter non-UK bank account payment reference', 1),
      ...createCasesMaxLengthError('Payment reference', 18, 3),
    },
    nonUkBankNameOnAccount: {
      required: createCasesError('Enter name on account', 1),
      ...createCasesMaxLengthError('Name on account', 18, 3),
    },
    nonUkBankAccountNumber: createCasesMaxLengthError('Account number', 20, 1),
    nonUkBankBicSwiftCode: {
      internationalIdentifierRequired: createCasesError('Enter either BIC or SWIFT code or IBAN number', 2),
      internationalIdentifierPattern: createCasesError('Enter correct BIC or SWIFT code or IBAN number', 2),
    },
    nonUkBankIban: {
      internationalIdentifierPattern: createCasesError('Enter correct BIC or SWIFT code or IBAN number', 2),
    },
    nonUkBankName: createCasesMaxLengthError('Bank name', 100, 1),
    nonUkBankBranchSortCode: {
      branchSortCodePattern: createCasesError('Enter correct branch or sort code', 2),
      branchSortCodeLength: createCasesError('Branch or sort code must be 12 numbers or fewer', 3),
    },
  },
} as const;
