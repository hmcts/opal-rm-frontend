import type { AuthorityPatchRequest } from '../interfaces/opal-maintenance-authority-patch-request.interface';
import type { RespondentAccountHeaderSummary } from '../interfaces/opal-maintenance-respondent-account.interface';

export type RespondentCaseInformationPatch =
  | (AuthorityPatchRequest & { case_type?: never })
  | { case_type: NonNullable<RespondentAccountHeaderSummary['caseType']>; authority?: never };
