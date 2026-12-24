import { inject } from '@angular/core';
import type { ResolveFn } from '@angular/router';
import { resolveAccountDetails } from '../account-details-route-reads';
import { APPLICANT_ACCOUNT_ID_PARAM } from '../constants/cases-account-routing-paths.constant';
import { OpalMaintenanceService } from '../../../../services/opal-maintenance-service/opal-maintenance.service';
import type { ApplicantAccountLoad } from '../types/applicant-account-load.type';

export const applicantAccountDetailsResolver: ResolveFn<ApplicantAccountLoad> = (route) => {
  // The account route guard validates this ID before resolution.
  const accountId = Number(route.paramMap.get(APPLICANT_ACCOUNT_ID_PARAM));
  const maintenance = inject(OpalMaintenanceService);
  return resolveAccountDetails(accountId, maintenance.getApplicantAccountHeaderSummary(accountId), () =>
    maintenance.getApplicantAccountAtAGlance(accountId),
  );
};
