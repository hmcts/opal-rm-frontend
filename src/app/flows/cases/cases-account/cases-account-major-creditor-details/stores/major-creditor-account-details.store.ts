import { inject } from '@angular/core';
import { OpalMaintenanceService } from '../../../../services/opal-maintenance-service/opal-maintenance.service';
import { createAccountDetailsStore } from '../../stores/with-account-details-reads';

export const MajorCreditorAccountDetailsStore = createAccountDetailsStore(() => {
  const maintenance = inject(OpalMaintenanceService);
  return {
    header: (accountId) => maintenance.getMajorCreditorAccountHeaderSummary(accountId),
    summary: (accountId) => maintenance.getMajorCreditorAccountAtAGlance(accountId),
  };
});
