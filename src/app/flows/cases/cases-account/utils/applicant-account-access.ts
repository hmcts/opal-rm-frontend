import { PERMISSIONS } from '@app/constants/permissions.constant';
import type { IOpalUserState } from '@hmcts/opal-frontend-common/services/opal-user-service/interfaces';
import type { PermissionsService } from '@hmcts/opal-frontend-common/services/permissions-service';

export function canViewApplicantAccounts(permissions: PermissionsService, userState: IOpalUserState): boolean {
  return permissions.getUniquePermissions(userState).includes(PERMISSIONS['search-and-view-accounts']);
}
