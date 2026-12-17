import type { CasesCreateCasefileCaseType } from '../../cases-create-casefile/types/cases-create-casefile-case-type.type';

interface ICasesDraftMinorCreditorAccount {
  accountId: number | null;
  accountNumber: string;
}

export interface ICasesDraftRow {
  id: number;
  respondent: string | null;
  applicant: string | null;
  submittedByName: string | null;
  caseType: CasesCreateCasefileCaseType;
  created: string;
  statusDate: string;
  approved: string | null;
  respondentAccount: string | null;
  respondentAccountId: number | null;
  applicantAccount: string | null;
  applicantAccountId: number | null;
  minorCreditorAccounts: readonly ICasesDraftMinorCreditorAccount[];
}
