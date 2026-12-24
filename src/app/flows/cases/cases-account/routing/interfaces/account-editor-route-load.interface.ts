import type { AccountDetailsRouteLoad } from './account-details-route-load.interface';
import type { AccountDetailsRead } from '../../../../services/opal-maintenance-service/interfaces/opal-maintenance-account-read.interface';
import type { AccountEditorSetupResult } from '../../types/account-editor-setup-result.type';

export interface AccountEditorRouteLoad<Header, Entry> extends AccountDetailsRouteLoad<
  AccountEditorSetupResult<Entry>
> {
  header: AccountDetailsRead<Header>;
}
