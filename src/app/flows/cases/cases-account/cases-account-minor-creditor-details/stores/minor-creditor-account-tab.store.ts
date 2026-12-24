import { inject } from '@angular/core';
import { signalStore } from '@ngrx/signals';
import type { MinorCreditorAccountHeaderSummary } from '../../../../services/opal-maintenance-service/interfaces/opal-maintenance-minor-creditor-account.interface';
import type { MinorCreditorAccountIdentity } from '../../../../services/opal-maintenance-service/interfaces/opal-maintenance-minor-creditor-identity.interface';
import type { MinorCreditorAccountDetails } from '../../../../services/opal-maintenance-service/interfaces/opal-maintenance-minor-creditor-details.interface';
import { OpalMaintenanceService } from '../../../../services/opal-maintenance-service/opal-maintenance.service';
import { matchesMinorCreditorAccountIdentity } from '../../../../services/opal-maintenance-service/utils/opal-maintenance-minor-creditor-identity';
import { withAccountDetailsTabRead } from '../../stores/with-account-details-tab-read';
import { MinorCreditorAccountDetailsStore } from './minor-creditor-account-details.store';

export const MinorCreditorAccountTabStore = signalStore(
  withAccountDetailsTabRead<
    MinorCreditorAccountHeaderSummary,
    MinorCreditorAccountIdentity,
    MinorCreditorAccountDetails
  >(() => {
    const maintenance = inject(OpalMaintenanceService);
    return {
      parent: inject(MinorCreditorAccountDetailsStore),
      accountId: (header) => header.creditorAccountId,
      capture: (header) =>
        header.partyId == null ? null : { creditorAccountId: header.creditorAccountId, partyId: header.partyId },
      matches: matchesMinorCreditorAccountIdentity,
      read: (id, identity) => maintenance.getMinorCreditorAccountDetails(id, identity),
    };
  }),
);
