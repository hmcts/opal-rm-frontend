import { inject } from '@angular/core';
import { signalStore } from '@ngrx/signals';
import { OpalMaintenanceService } from '../../../services/opal-maintenance-service/opal-maintenance.service';
import { withAccountDetailsReads } from '../../stores/with-account-details-reads';

export const MajorCreditorAccountDetailsStore = signalStore(
  withAccountDetailsReads(() => {
    const maintenance = inject(OpalMaintenanceService);
    return {
      header: (accountId) => maintenance.getMajorCreditorAccountHeaderSummary(accountId),
      summary: (accountId) => maintenance.getMajorCreditorAccountAtAGlance(accountId),
    };
  }),
);
