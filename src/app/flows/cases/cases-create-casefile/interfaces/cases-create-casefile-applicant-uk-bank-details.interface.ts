import { CASES_APPLICANT_BANK_TYPES } from '../../constants/cases-applicant-bank-types.constant';

export interface ICasesCreateCasefileApplicantUkBankDetails {
  type: typeof CASES_APPLICANT_BANK_TYPES.UK;
  nameOnAccount: string;
  sortCode: string;
  accountNumber: string;
  paymentReference: string;
}
