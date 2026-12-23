import type { Observable } from 'rxjs';
import type { OpalMaintenanceService } from '../../services/opal-maintenance-service/opal-maintenance.service';
import type { AccountDetailsRead } from '../services/account-details-read.service';

export interface AccountChangePermissionConfig<Header extends { businessUnitId: number } = { businessUnitId: number }> {
  action?: 'note';
  noteOrigin?: { returnTab: string };
  idParam: string;
  accountRoute: string;
  entity: string;
  header(service: OpalMaintenanceService, id: number): Observable<AccountDetailsRead<Header>>;
}
