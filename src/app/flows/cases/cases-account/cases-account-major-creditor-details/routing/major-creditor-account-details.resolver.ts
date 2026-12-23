import { inject } from '@angular/core';
import type { ResolveFn } from '@angular/router';
import { resolveAccountDetails, type AccountDetailsRouteLoad } from '../../routing/account-details-route-reads';
import type {
  MajorCreditorAccountAtAGlance,
  MajorCreditorAccountHeaderSummary,
} from '../../../../services/opal-maintenance-service/interfaces/opal-maintenance-major-creditor-account.interface';
import { OpalMaintenanceService } from '../../../../services/opal-maintenance-service/opal-maintenance.service';
import type { ResolvedAccountDetails } from '../../services/account-details-read.service';

export type ResolvedMajorCreditorAccount = ResolvedAccountDetails<
  MajorCreditorAccountHeaderSummary,
  MajorCreditorAccountAtAGlance
>;

export type MajorCreditorAccountLoad = AccountDetailsRouteLoad<ResolvedMajorCreditorAccount>;

export const majorCreditorAccountDetailsResolver: ResolveFn<MajorCreditorAccountLoad> = (route) => {
  // The Major Creditor route guard validates this ID before resolution.
  const accountId = Number(route.paramMap.get('creditorAccountId'));

  const maintenance = inject(OpalMaintenanceService);
  return resolveAccountDetails(accountId, maintenance.getMajorCreditorAccountHeaderSummary(accountId), () =>
    maintenance.getMajorCreditorAccountAtAGlance(accountId),
  );
};
