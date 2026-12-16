import type { OpalMaintenanceService } from '../../services/opal-maintenance-service/opal-maintenance.service';
import type { IOpalMaintenanceCountryReferenceDataResponse } from '../../services/opal-maintenance-service/interfaces/opal-maintenance-country-reference-data-response.interface';
import type { AccountDetailsRead } from '../services/account-details-read.service';
import type { AccountChangePermissionConfig } from './account-change-permission-config.interface';
import type { Observable } from 'rxjs';
export interface AccountEditorResolveConfig<Header extends { businessUnitId: number }, Details, Entry> {
  admission: AccountChangePermissionConfig<Header>;
  readDetails(service: OpalMaintenanceService, header: Header): Observable<AccountDetailsRead<Details>>;
  prepare(
    accountId: number,
    header: Header,
    details: AccountDetailsRead<Details>,
    countries: IOpalMaintenanceCountryReferenceDataResponse,
  ): Omit<Entry, 'key'>;
}
