import type { IOpalUserState } from '@hmcts/opal-frontend-common/services/opal-user-service/interfaces';
import type { PermissionsService } from '@hmcts/opal-frontend-common/services/permissions-service';
import type { AccountNoteConfig } from '../routing/interfaces/account-note-config.interface';
import { ACCOUNT_NOTE_PATH, ACCOUNT_NOTE_DENIED_PATH } from '../routing/constants/cases-account-routing-paths.constant';
import { getAccountNoteAccess } from './account-details-access';

export interface AccountNoteLink {
  commands: (string | number)[];
  origin: { returnTab?: string };
}

export function accountNoteLink(
  config: AccountNoteConfig,
  accountId: number | null,
  businessUnitId: number | undefined,
  returnTab: string | undefined,
  permissions: PermissionsService,
  user: IOpalUserState,
): AccountNoteLink | null {
  const access = getAccountNoteAccess(permissions, user, businessUnitId);
  if (!accountId || access === 'hidden') return null;
  const path = access === 'allowed' ? ACCOUNT_NOTE_PATH : ACCOUNT_NOTE_DENIED_PATH;
  return { commands: [config.accountRoute, accountId, ...path.split('/')], origin: { returnTab } };
}
