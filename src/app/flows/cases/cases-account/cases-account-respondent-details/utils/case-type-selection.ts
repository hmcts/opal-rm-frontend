import { CASES_CASE_TYPES } from '../../../constants/cases-case-types.constant';
import type { RespondentAccountHeaderSummary } from '../../../services/opal-maintenance-service/interfaces/opal-maintenance-respondent-account.interface';

export type CaseType = NonNullable<RespondentAccountHeaderSummary['caseType']>;
export const caseTypeOptions = Object.values(CASES_CASE_TYPES);

export function isCaseType(value: unknown): value is CaseType {
  return caseTypeOptions.some((option) => option === value);
}
