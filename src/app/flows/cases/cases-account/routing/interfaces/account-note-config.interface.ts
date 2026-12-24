import type { AccountNoteContext } from '../../../../services/opal-maintenance-service/interfaces/opal-maintenance-account-note-request.interface';
import type { AccountChangePermissionConfig } from './account-change-permission-config.interface';
import type { AccountNoteHeader } from './account-note-header.interface';

export interface AccountNoteConfig extends AccountChangePermissionConfig<AccountNoteHeader> {
  action: 'note';
  recordType: AccountNoteContext['recordType'];
  tabs: readonly string[];
  navigationInfo: object;
}
