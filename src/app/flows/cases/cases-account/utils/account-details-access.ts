import { PERMISSIONS } from '@app/constants/permissions.constant';
import type { IOpalUserState } from '@hmcts/opal-frontend-common/services/opal-user-service/interfaces';
import type { PermissionsService } from '@hmcts/opal-frontend-common/services/permissions-service';
import { isPositiveId } from '../../../services/opal-maintenance-service/utils/opal-maintenance-response-guards';

type AccountActionAccess = 'hidden' | 'allowed' | 'denied';

export function canViewAccountDetails(permissions: PermissionsService, userState: IOpalUserState): boolean {
  return permissions.getUniquePermissions(userState).includes(PERMISSIONS['search-and-view-accounts']);
}

function accountAccess(
  permission: number,
  permissions: PermissionsService,
  userState: IOpalUserState,
  businessUnitId: number | undefined,
): AccountActionAccess {
  const roles = userState.business_unit_users ?? [];
  if (!isPositiveId(businessUnitId) || !roles.length || !permissions.hasPermissionAccess(permission, roles))
    return 'hidden';

  return permissions.hasBusinessUnitPermissionAccess(permission, businessUnitId, roles) ? 'allowed' : 'denied';
}

export function getAccountMaintenanceAccess(
  permissions: PermissionsService,
  userState: IOpalUserState,
  businessUnitId: number | undefined,
): AccountActionAccess {
  return accountAccess(PERMISSIONS['account-maintenance'], permissions, userState, businessUnitId);
}

export function getAccountNoteAccess(
  permissions: PermissionsService,
  userState: IOpalUserState,
  businessUnitId: number | undefined,
): AccountActionAccess {
  return accountAccess(PERMISSIONS['rm-add-account-notes'], permissions, userState, businessUnitId);
}
