import type { OPAL_MAINTENANCE_CASE_TYPES } from '../constants/opal-maintenance-case-types.constant';

export type OpalMaintenanceCaseType = (typeof OPAL_MAINTENANCE_CASE_TYPES)[keyof typeof OPAL_MAINTENANCE_CASE_TYPES];
