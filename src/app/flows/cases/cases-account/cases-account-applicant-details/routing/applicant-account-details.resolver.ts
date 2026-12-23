import { inject } from '@angular/core';
import type { ResolveFn } from '@angular/router';
import { resolveAccountDetails, type AccountDetailsRouteLoad } from '../../routing/account-details-route-reads';
import { APPLICANT_ACCOUNT_ID_PARAM } from '../../routing/cases-account-details-root.constant';
import type { ResolvedAccountDetails } from '../../services/account-details-read.service';
import type {
  ApplicantAccountHeaderSummary,
  ApplicantAccountAtAGlance,
} from '../../../../services/opal-maintenance-service/interfaces/opal-maintenance-applicant-account.interface';
import { OpalMaintenanceService } from '../../../../services/opal-maintenance-service/opal-maintenance.service';

export type ResolvedApplicantAccount = ResolvedAccountDetails<ApplicantAccountHeaderSummary, ApplicantAccountAtAGlance>;
export type ApplicantAccountLoad = AccountDetailsRouteLoad<ResolvedApplicantAccount>;

export const applicantAccountDetailsResolver: ResolveFn<ApplicantAccountLoad> = (route) => {
  // The account route guard validates this ID before resolution.
  const accountId = Number(route.paramMap.get(APPLICANT_ACCOUNT_ID_PARAM));
  const maintenance = inject(OpalMaintenanceService);
  return resolveAccountDetails(accountId, maintenance.getApplicantAccountHeaderSummary(accountId), () =>
    maintenance.getApplicantAccountAtAGlance(accountId),
  );
};
