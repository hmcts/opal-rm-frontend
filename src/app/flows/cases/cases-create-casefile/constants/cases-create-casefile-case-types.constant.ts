import { OPAL_MAINTENANCE_CASE_TYPES } from '../../../services/opal-maintenance-service/constants/opal-maintenance-case-types.constant';

export const CASES_CREATE_CASEFILE_CASE_TYPES = {
  REMO_IN: OPAL_MAINTENANCE_CASE_TYPES.REMO_IN,
  REMO_OUT: OPAL_MAINTENANCE_CASE_TYPES.REMO_OUT,
  REMO_OUT_CMS: OPAL_MAINTENANCE_CASE_TYPES.REMO_OUT_CMS,
} as const;
