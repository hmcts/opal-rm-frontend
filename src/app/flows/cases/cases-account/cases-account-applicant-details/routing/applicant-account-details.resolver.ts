import type { AccountDetailsRouteLoad } from '../../routing/account-details-route-reads';
import { inject } from '@angular/core';
import type { ResolveFn } from '@angular/router';
import { filter, forkJoin, map } from 'rxjs';
import type {
  ApplicantAccountAtAGlance,
  ApplicantAccountHeaderSummary,
} from '../../../services/opal-maintenance-service/interfaces/opal-maintenance-applicant-account.interface';
import { OpalMaintenanceService } from '../../../services/opal-maintenance-service/opal-maintenance.service';
import { AccountDetailsReadService, type ResolvedAccountDetails } from '../../services/account-details-read.service';

export type ResolvedApplicantAccount = ResolvedAccountDetails<ApplicantAccountHeaderSummary, ApplicantAccountAtAGlance>;

export type ApplicantAccountLoad = AccountDetailsRouteLoad<ResolvedApplicantAccount>;

export const applicantAccountDetailsResolver: ResolveFn<ApplicantAccountLoad> = (route) => {
  // The Applicant route guard validates this ID before resolution.
  const accountId = Number(route.paramMap.get('applicantAccountId'));

  const maintenance = inject(OpalMaintenanceService);
  const accountReads = inject(AccountDetailsReadService);
  // The shared interceptor owns terminal redirects. Completing either read without a value cancels its sibling.
  const reads = forkJoin({
    header: accountReads
      .read(() => maintenance.getApplicantAccountHeaderSummary(accountId))
      .pipe(filter((result) => result.status !== 'unavailable')),
    summary: accountReads
      .read(() => maintenance.getApplicantAccountAtAGlance(accountId))
      .pipe(filter((result) => result.status !== 'unavailable')),
  }).pipe(map((reads) => ({ accountId, ...reads })));
  return { accountId, reads };
};
