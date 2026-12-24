import { inject } from '@angular/core';
import { PermissionsService } from '@hmcts/opal-frontend-common/services/permissions-service';
import { GlobalStore } from '@hmcts/opal-frontend-common/stores/global';
import { PERMISSIONS } from '@app/constants/permissions.constant';
import type { IOpalMaintenanceCountryReferenceDataResponse } from '../../../../services/opal-maintenance-service/interfaces/opal-maintenance-country-reference-data-response.interface';
import type { MinorCreditorAccountHeaderSummary } from '../../../../services/opal-maintenance-service/interfaces/opal-maintenance-minor-creditor-account.interface';
import type { MinorCreditorAccountDetails } from '../../../../services/opal-maintenance-service/interfaces/opal-maintenance-minor-creditor-details.interface';
import { createAccountEditorResolver, readEditorCountries } from './account-editor.resolver';
import {
  MINOR_CREDITOR_ACCOUNT_ID_PARAM,
  MINOR_CREDITOR_ACCOUNT_ROUTE,
} from '../constants/cases-account-routing-paths.constant';
import { MinorCreditorAccountChangeMapperService } from '../../cases-account-minor-creditor-details/services/minor-creditor-account-change-mapper.service';
import type { MinorCreditorAccountChangeEntry } from '../../cases-account-minor-creditor-details/types/minor-creditor-account-change-entry.type';

export const minorCreditorAccountChangeResolver = createAccountEditorResolver<
  MinorCreditorAccountHeaderSummary,
  MinorCreditorAccountDetails,
  MinorCreditorAccountChangeEntry,
  IOpalMaintenanceCountryReferenceDataResponse
>(() => {
  const mapper = inject(MinorCreditorAccountChangeMapperService);
  const permissions = inject(PermissionsService);
  const global = inject(GlobalStore);
  return {
    admission: {
      idParam: MINOR_CREDITOR_ACCOUNT_ID_PARAM,
      accountRoute: MINOR_CREDITOR_ACCOUNT_ROUTE,
      entity: 'creditor',
      header: (maintenance, id) => maintenance.getMinorCreditorAccountHeaderSummary(id),
    },
    readReferenceData: readEditorCountries,
    readDetails: (maintenance, { creditorAccountId, partyId }) => {
      if (!partyId) throw new Error('Missing Minor creditor party');
      return maintenance.getMinorCreditorAccountDetails(creditorAccountId, { creditorAccountId, partyId });
    },
    prepare: (_id, header, details, countries) => {
      const roles = global.userState().business_unit_users;
      const allowBankSetup =
        details.body.bank.type === 'None or not applicable' &&
        !!roles?.length &&
        permissions.hasBusinessUnitPermissionAccess(
          PERMISSIONS['view-creditor-bank-details'],
          header.businessUnitId,
          roles,
        );
      return mapper.toEntry(header, details, countries, allowBankSetup);
    },
  };
});
