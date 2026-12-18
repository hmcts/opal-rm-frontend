import { CASES_APPLICANT_BANK_TYPES } from '../../constants/cases-applicant-bank-types.constant';

export interface ICasesCreateCasefileApplicantNonUkBankDetails {
  type: typeof CASES_APPLICANT_BANK_TYPES.NON_UK;
  nameOnAccount: string;
  accountNumber: string | null;
  paymentReference: string | null;
  bicSwiftCode: string | null;
  iban: string | null;
  bankName: string | null;
  branchSortCode: string | null;
}
