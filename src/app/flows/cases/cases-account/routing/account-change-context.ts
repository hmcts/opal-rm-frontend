import { inject } from '@angular/core';
import { ActivatedRouteSnapshot, Router, UrlTree } from '@angular/router';
import { PAGES_ROUTING_PATHS } from '@hmcts/opal-frontend-common/pages/routing/constants';
import { PermissionsService } from '@hmcts/opal-frontend-common/services/permissions-service';
import { GlobalStore } from '@hmcts/opal-frontend-common/stores/global';
import { GLOBAL_ERROR_STATE } from '@hmcts/opal-frontend-common/stores/global/constants';
import { map, of, type Observable } from 'rxjs';
import { OpalMaintenanceService } from '../../services/opal-maintenance-service/opal-maintenance.service';
import type { AccountChangePermissionConfig } from '../interfaces/account-change-permission-config.interface';
import { AccountDetailsReadService, type AccountDetailsRead } from '../services/account-details-read.service';
import { canViewAccountDetails, getAccountMaintenanceAccess } from '../utils/account-details-access';

export function readAccountChangeContext<Header extends { businessUnitId: number }>(
  config: AccountChangePermissionConfig<Header>,
  route: ActivatedRouteSnapshot,
): Observable<AccountDetailsRead<Header> | UrlTree | null> {
  const router = inject(Router);
  const permissions = inject(PermissionsService);
  const global = inject(GlobalStore);
  const user = global.userState();
  const denied = router.createUrlTree([PAGES_ROUTING_PATHS.children.permissionDenied]);
  if (!canViewAccountDetails(permissions, user)) return of(denied);
  const id = accountChangeRouteId(route, config.idParam);
  const maintenance = inject(OpalMaintenanceService);
  return inject(AccountDetailsReadService)
    .read(() => config.header(maintenance, id))
    .pipe(
      map((result) => {
        if (result.status === 'unavailable') return null;
        if (result.status === 'failed') {
          global.setBannerError({ ...GLOBAL_ERROR_STATE, ...result.error, error: true });
          return null;
        }
        const access = getAccountMaintenanceAccess(permissions, user, result.value.body.businessUnitId);
        if (access === 'allowed') return result.value;
        return access === 'denied'
          ? router.createUrlTree([config.accountRoute, id, config.entity, 'change', 'permission-denied'])
          : denied;
      }),
    );
}

export function accountChangeRouteId(route: ActivatedRouteSnapshot, idParam: string): number {
  let accountRoute: ActivatedRouteSnapshot | null = route;
  while (accountRoute && !accountRoute.paramMap.has(idParam)) accountRoute = accountRoute.parent;
  return Number(accountRoute?.paramMap.get(idParam));
}
