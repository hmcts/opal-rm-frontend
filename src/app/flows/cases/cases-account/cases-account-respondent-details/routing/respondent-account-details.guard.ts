import { isPlatformServer } from '@angular/common';
import { inject, PLATFORM_ID } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { resolveFeatureFlagGuard } from '@hmcts/opal-frontend-common/guards/feature-flag';
import { PAGES_ROUTING_PATHS } from '@hmcts/opal-frontend-common/pages/routing/constants';
import { PermissionsService } from '@hmcts/opal-frontend-common/services/permissions-service';
import { GlobalStore } from '@hmcts/opal-frontend-common/stores/global';
import { GLOBAL_ERROR_STATE } from '@hmcts/opal-frontend-common/stores/global/constants';
import { map } from 'rxjs';
import { AccountDetailsReadService } from '../../services/account-details-read.service';
import { OpalMaintenanceService } from '../../../services/opal-maintenance-service/opal-maintenance.service';
import { getAccountMaintenanceAccess, canViewAccountDetails } from '../../utils/account-details-access';
import {
  RESPONDENT_ACCOUNT_ROUTE,
  RESPONDENT_ACCOUNT_DETAILS_FLAG,
  respondentAccountRouteId,
} from './cases-account-respondent-navigation';

export const respondentAccountDetailsGuard: CanActivateFn = async (route, state) => {
  const router = inject(Router);
  const accountId =
    route.paramMap.get('respondentAccountId') ?? route.parent?.paramMap.get('respondentAccountId') ?? null;
  const server = isPlatformServer(inject(PLATFORM_ID));
  const flags: Record<string, unknown> = inject(GlobalStore).featureFlags();
  const enabled = server
    ? flags[RESPONDENT_ACCOUNT_DETAILS_FLAG]
    : await resolveFeatureFlagGuard(RESPONDENT_ACCOUNT_DETAILS_FLAG, route, state);
  if (server && enabled === undefined) return false;
  if (enabled !== true) return router.createUrlTree([`/${PAGES_ROUTING_PATHS.children.accessDenied}`]);
  return (
    respondentAccountRouteId(accountId) !== null ||
    router.createUrlTree([`/${PAGES_ROUTING_PATHS.children.internalServerError}`])
  );
};

export const respondentTabPermissionGuard: CanActivateFn = (route) =>
  route.fragment !== 'respondent' ||
  canViewAccountDetails(inject(PermissionsService), inject(GlobalStore).userState()) ||
  inject(Router).createUrlTree([PAGES_ROUTING_PATHS.children.permissionDenied]);

export const respondentChangePermissionGuard: CanActivateFn = (route) => {
  const router = inject(Router);
  const permissions = inject(PermissionsService);
  const global = inject(GlobalStore);
  const user = global.userState();
  const denied = router.createUrlTree([PAGES_ROUTING_PATHS.children.permissionDenied]);
  if (!canViewAccountDetails(permissions, user)) return denied;
  const id = Number(route.parent!.paramMap.get('respondentAccountId'));
  const maintenance = inject(OpalMaintenanceService);
  return inject(AccountDetailsReadService)
    .read(() => maintenance.getRespondentAccountHeaderSummary(id))
    .pipe(
      map((result) => {
        if (result.status === 'unavailable') return false; // The HTTP interceptor owns the terminal redirect.
        if (result.status === 'failed') {
          global.setBannerError({ ...GLOBAL_ERROR_STATE, ...result.error, error: true });
          return false;
        }
        const { body } = result.value;
        const access = getAccountMaintenanceAccess(permissions, user, body.businessUnitId);
        if (access === 'allowed') return true;
        return access === 'denied'
          ? router.createUrlTree([RESPONDENT_ACCOUNT_ROUTE, id, 'respondent', 'change', 'permission-denied'])
          : denied;
      }),
    );
};
