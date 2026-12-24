import { inject } from '@angular/core';
import { signalStore } from '@ngrx/signals';
import type { ApplicantAccountHeaderSummary } from '../../../../services/opal-maintenance-service/interfaces/opal-maintenance-applicant-account.interface';
import type { ApplicantAccountDetails } from '../../../../services/opal-maintenance-service/interfaces/opal-maintenance-applicant-details.interface';
import type { ApplicantAccountIdentity } from '../../../../services/opal-maintenance-service/interfaces/opal-maintenance-applicant-identity.interface';
import { matchesApplicantAccountIdentity } from '../../../../services/opal-maintenance-service/utils/opal-maintenance-applicant-identity';
import { OpalMaintenanceService } from '../../../../services/opal-maintenance-service/opal-maintenance.service';
import { withAccountDetailsTabRead } from '../../stores/with-account-details-tab-read';
import { ApplicantAccountDetailsStore } from './applicant-account-details.store';

export const ApplicantAccountTabStore = signalStore(
  withAccountDetailsTabRead<ApplicantAccountHeaderSummary, ApplicantAccountIdentity, ApplicantAccountDetails>(() => {
    const maintenance = inject(OpalMaintenanceService);
    return {
      parent: inject(ApplicantAccountDetailsStore),
      accountId: (header) => header.applicantAccountId,
      capture: ({ applicantAccountId, respondentAccountId, applicantAccountPartyId, partyId }) => ({
        applicantAccountId,
        respondentAccountId,
        applicantAccountPartyId,
        partyId,
      }),
      matches: matchesApplicantAccountIdentity,
      read: (id, identity) => maintenance.getApplicantAccountDetails(id, identity),
    };
  }),
);
