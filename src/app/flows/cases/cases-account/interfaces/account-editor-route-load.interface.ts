import type { AccountDetailsRouteLoad } from '../routing/account-details-route-reads';
import type { AccountDetailsRead } from '../services/account-details-read.service';
import type { AccountEditorSetupResult } from '../types/account-editor-setup-result.type';
export interface AccountEditorRouteLoad<Header, Entry> extends AccountDetailsRouteLoad<
  AccountEditorSetupResult<Entry>
> {
  header: AccountDetailsRead<Header>;
}
