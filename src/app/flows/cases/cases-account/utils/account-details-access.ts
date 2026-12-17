import { PERMISSIONS } from '@app/constants/permissions.constant';
import type { IOpalUserState } from '@hmcts/opal-frontend-common/services/opal-user-service/interfaces';
import type { PermissionsService } from '@hmcts/opal-frontend-common/services/permissions-service';

export function canViewAccountDetails(permissions: PermissionsService, userState: IOpalUserState): boolean {
  return permissions.getUniquePermissions(userState).includes(PERMISSIONS['search-and-view-accounts']);
}

export function getAccountMaintenanceAccess(
  permissions: PermissionsService,
  userState: IOpalUserState,
  businessUnitId: number | undefined,
): 'hidden' | 'allowed' | 'denied' {
  const roles = userState.business_unit_users ?? [];
  const permission = PERMISSIONS['account-maintenance'];
  if (!businessUnitId || !roles.length || !permissions.hasPermissionAccess(permission, roles)) return 'hidden';

  return permissions.hasBusinessUnitPermissionAccess(permission, businessUnitId, roles) ? 'allowed' : 'denied';
}
