import { OPAL_MAINTENANCE_CASE_TYPES } from '../../../../services/opal-maintenance-service/constants/opal-maintenance-case-types.constant';
import type { CaseType } from '../types/case-type.type';

export const caseTypeOptions = Object.values(OPAL_MAINTENANCE_CASE_TYPES);

export function isCaseType(value: unknown): value is CaseType {
  return caseTypeOptions.some((option) => option === value);
}
