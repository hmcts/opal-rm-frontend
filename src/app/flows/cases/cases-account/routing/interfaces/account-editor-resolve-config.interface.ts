import type { OpalMaintenanceService } from '../../../../services/opal-maintenance-service/opal-maintenance.service';
import type { AccountDetailsRead } from '../../../../services/opal-maintenance-service/interfaces/opal-maintenance-account-read.interface';
import type { AccountChangePermissionConfig } from './account-change-permission-config.interface';
import type { Observable } from 'rxjs';
export type AccountEditorResolveConfig<Header extends { businessUnitId: number }, Details, Entry, ReferenceData> =
  | {
      admission: AccountChangePermissionConfig<Header>;
      prepareHeader(accountId: number, header: AccountDetailsRead<Header>): Omit<Entry, 'key'>;
    }
  | {
      admission: AccountChangePermissionConfig<Header>;
      readDetails(service: OpalMaintenanceService, header: Header): Observable<AccountDetailsRead<Details>>;
      readReferenceData(service: OpalMaintenanceService, header: Header): Observable<ReferenceData>;
      prepare(
        accountId: number,
        header: Header,
        details: AccountDetailsRead<Details>,
        referenceData: ReferenceData,
      ): Omit<Entry, 'key'>;
    };
