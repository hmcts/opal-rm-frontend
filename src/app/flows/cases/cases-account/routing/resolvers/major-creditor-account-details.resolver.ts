import { CREDITOR_ACCOUNT_ID_PARAM } from '../constants/cases-account-routing-paths.constant';
import { inject } from '@angular/core';
import type { ResolveFn } from '@angular/router';
import { resolveAccountDetails } from '../account-details-route-reads';
import { OpalMaintenanceService } from '../../../../services/opal-maintenance-service/opal-maintenance.service';
import type { MajorCreditorAccountLoad } from '../types/major-creditor-account-load.type';

export const majorCreditorAccountDetailsResolver: ResolveFn<MajorCreditorAccountLoad> = (route) => {
  // The Major Creditor route guard validates this ID before resolution.
  const accountId = Number(route.paramMap.get(CREDITOR_ACCOUNT_ID_PARAM));

  const maintenance = inject(OpalMaintenanceService);
  return resolveAccountDetails(accountId, maintenance.getMajorCreditorAccountHeaderSummary(accountId), () =>
    maintenance.getMajorCreditorAccountAtAGlance(accountId),
  );
};
