import { inject } from '@angular/core';
import type { ResolveFn } from '@angular/router';
import { resolveAccountDetails, type AccountDetailsRouteLoad } from '../../routing/account-details-route-reads';
import type { ResolvedAccountDetails } from '../../services/account-details-read.service';
import type {
  MinorCreditorAccountHeaderSummary,
  MinorCreditorAccountAtAGlance,
} from '../../../services/opal-maintenance-service/interfaces/opal-maintenance-minor-creditor-account.interface';
import { OpalMaintenanceService } from '../../../services/opal-maintenance-service/opal-maintenance.service';

export type ResolvedMinorCreditorAccount = ResolvedAccountDetails<
  MinorCreditorAccountHeaderSummary,
  MinorCreditorAccountAtAGlance
>;
export type MinorCreditorAccountLoad = AccountDetailsRouteLoad<ResolvedMinorCreditorAccount>;

export const minorCreditorAccountDetailsResolver: ResolveFn<MinorCreditorAccountLoad> = (route) => {
  // The account route guard validates this ID before resolution.
  const accountId = Number(route.paramMap.get('creditorAccountId'));
  const maintenance = inject(OpalMaintenanceService);
  return resolveAccountDetails(accountId, maintenance.getMinorCreditorAccountHeaderSummary(accountId), () =>
    maintenance.getMinorCreditorAccountAtAGlance(accountId),
  );
};
