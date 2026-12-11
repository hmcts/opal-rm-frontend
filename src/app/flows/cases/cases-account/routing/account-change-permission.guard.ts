import { inject } from '@angular/core';
import { type CanActivateFn, Router } from '@angular/router';
import { PAGES_ROUTING_PATHS } from '@hmcts/opal-frontend-common/pages/routing/constants';
import { PermissionsService } from '@hmcts/opal-frontend-common/services/permissions-service';
import { GlobalStore } from '@hmcts/opal-frontend-common/stores/global';
import { GLOBAL_ERROR_STATE } from '@hmcts/opal-frontend-common/stores/global/constants';
import { map } from 'rxjs';
import { OpalMaintenanceService } from '../../services/opal-maintenance-service/opal-maintenance.service';
import type { AccountChangePermissionConfig } from '../interfaces/account-change-permission-config.interface';
import { AccountDetailsReadService } from '../services/account-details-read.service';
import { canViewAccountDetails, getAccountMaintenanceAccess } from '../utils/account-details-access';

export function createAccountChangePermissionGuard(config: AccountChangePermissionConfig): CanActivateFn {
  return (route) => {
    const router = inject(Router);
    const permissions = inject(PermissionsService);
    const global = inject(GlobalStore);
    const user = global.userState();
    const denied = router.createUrlTree([PAGES_ROUTING_PATHS.children.permissionDenied]);
    if (!canViewAccountDetails(permissions, user)) return denied;
    const id = Number(route.parent!.paramMap.get(config.idParam));
    const maintenance = inject(OpalMaintenanceService);
    return inject(AccountDetailsReadService)
      .read(() => config.header(maintenance, id))
      .pipe(
        map((result) => {
          if (result.status === 'unavailable') return false;
          if (result.status === 'failed') {
            global.setBannerError({ ...GLOBAL_ERROR_STATE, ...result.error, error: true });
            return false;
          }
          const access = getAccountMaintenanceAccess(permissions, user, result.value.body.businessUnitId);
          if (access === 'allowed') return true;
          return access === 'denied'
            ? router.createUrlTree([config.accountRoute, id, config.entity, 'change', 'permission-denied'])
            : denied;
        }),
      );
  };
}
