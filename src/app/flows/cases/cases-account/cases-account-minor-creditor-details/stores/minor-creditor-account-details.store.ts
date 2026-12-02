import { inject } from '@angular/core';
import { signalStore } from '@ngrx/signals';
import { OpalMaintenanceService } from '../../../services/opal-maintenance-service/opal-maintenance.service';
import { withAccountDetailsReads } from '../../stores/with-account-details-reads';

export const MinorCreditorAccountDetailsStore = signalStore(
  withAccountDetailsReads(() => {
    const maintenance = inject(OpalMaintenanceService);
    return {
      header: (accountId) => maintenance.getMinorCreditorAccountHeaderSummary(accountId),
      summary: (accountId) => maintenance.getMinorCreditorAccountAtAGlance(accountId),
    };
  }),
);
