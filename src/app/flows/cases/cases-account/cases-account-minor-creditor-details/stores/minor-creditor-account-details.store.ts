import { inject } from '@angular/core';
import { OpalMaintenanceService } from '../../../../services/opal-maintenance-service/opal-maintenance.service';
import { createAccountDetailsStore } from '../../stores/with-account-details-reads';

export const MinorCreditorAccountDetailsStore = createAccountDetailsStore(() => {
  const maintenance = inject(OpalMaintenanceService);
  return {
    header: (accountId) => maintenance.getMinorCreditorAccountHeaderSummary(accountId),
    summary: (accountId) => maintenance.getMinorCreditorAccountAtAGlance(accountId),
  };
});
