import { inject } from '@angular/core';
import { signalStore } from '@ngrx/signals';
import { OpalMaintenanceService } from '../../../services/opal-maintenance-service/opal-maintenance.service';
import { withAccountDetailsReads } from '../../stores/with-account-details-reads';

export const ApplicantAccountDetailsStore = signalStore(
  withAccountDetailsReads(() => {
    const maintenance = inject(OpalMaintenanceService);
    return {
      header: (accountId) => maintenance.getApplicantAccountHeaderSummary(accountId),
      summary: (accountId) => maintenance.getApplicantAccountAtAGlance(accountId),
    };
  }),
);
