import { inject } from '@angular/core';
import type { ResolveFn } from '@angular/router';
import { filter, forkJoin, map } from 'rxjs';
import type {
  MajorCreditorAccountAtAGlance,
  MajorCreditorAccountHeaderSummary,
} from '../../../services/opal-maintenance-service/interfaces/opal-maintenance-major-creditor-account.interface';
import { OpalMaintenanceService } from '../../../services/opal-maintenance-service/opal-maintenance.service';
import { AccountDetailsReadService, type ResolvedAccountDetails } from '../../services/account-details-read.service';

export type ResolvedMajorCreditorAccount = ResolvedAccountDetails<
  MajorCreditorAccountHeaderSummary,
  MajorCreditorAccountAtAGlance
>;

export const majorCreditorAccountDetailsResolver: ResolveFn<ResolvedMajorCreditorAccount> = (route) => {
  // The Major Creditor route guard validates this ID before resolution.
  const accountId = Number(route.paramMap.get('creditorAccountId'));

  const maintenance = inject(OpalMaintenanceService);
  const accountReads = inject(AccountDetailsReadService);
  // The shared interceptor owns terminal redirects. Completing either read without a value cancels its sibling.
  return forkJoin({
    header: accountReads
      .read(() => maintenance.getMajorCreditorAccountHeaderSummary(accountId))
      .pipe(filter((result) => result.status !== 'unavailable')),
    summary: accountReads
      .read(() => maintenance.getMajorCreditorAccountAtAGlance(accountId))
      .pipe(filter((result) => result.status !== 'unavailable')),
  }).pipe(map((reads) => ({ accountId, ...reads })));
};
