import type { AuthorityPatchRequest } from '../interfaces/opal-maintenance-authority-patch-request.interface';
import type { RespondentAccountHeaderSummary } from '../interfaces/opal-maintenance-respondent-account.interface';

export type RespondentCaseInformationPatch =
  | (AuthorityPatchRequest & { case_type?: never; account_comment?: never })
  | { case_type: NonNullable<RespondentAccountHeaderSummary['caseType']>; authority?: never; account_comment?: never }
  | { account_comment: string; case_type?: never; authority?: never };
