import { OPAL_MAINTENANCE_CASE_TYPES } from '../../../../services/opal-maintenance-service/constants/opal-maintenance-case-types.constant';
import type { RespondentAccountHeaderSummary } from '../../../../services/opal-maintenance-service/interfaces/opal-maintenance-respondent-account.interface';

export type CaseType = NonNullable<RespondentAccountHeaderSummary['caseType']>;
export const caseTypeOptions = Object.values(OPAL_MAINTENANCE_CASE_TYPES);

export function isCaseType(value: unknown): value is CaseType {
  return caseTypeOptions.some((option) => option === value);
}
