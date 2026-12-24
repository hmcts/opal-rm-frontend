import { creditorRouteId } from '../creditor-route-id';
import { isPlatformServer } from '@angular/common';
import { inject, PLATFORM_ID } from '@angular/core';
import { type CanActivateFn, Router } from '@angular/router';
import { resolveFeatureFlagGuard } from '@hmcts/opal-frontend-common/guards/feature-flag';
import { PAGES_ROUTING_PATHS } from '@hmcts/opal-frontend-common/pages/routing/constants';
import { PermissionsService } from '@hmcts/opal-frontend-common/services/permissions-service';
import { GlobalStore } from '@hmcts/opal-frontend-common/stores/global';
import { canViewAccountDetails } from '../../utils/account-details-access';
import {
  ACCOUNT_DETAILS_FLAG,
  MINOR_CREDITOR_ACCOUNT_ID_PARAM,
} from '../constants/cases-account-routing-paths.constant';

export const creditorAccountGuard: CanActivateFn = async (route, state) => {
  const router = inject(Router);
  const global = inject(GlobalStore);
  const permissions = inject(PermissionsService);
  const server = isPlatformServer(inject(PLATFORM_ID));
  const flags: Record<string, unknown> = global.featureFlags();
  const enabled = server
    ? flags[ACCOUNT_DETAILS_FLAG]
    : await resolveFeatureFlagGuard(ACCOUNT_DETAILS_FLAG, route, state);
  if (server && enabled === undefined) return false;
  if (enabled !== true) return router.createUrlTree([PAGES_ROUTING_PATHS.children.accessDenied]);

  if (!creditorRouteId(route.paramMap.get(MINOR_CREDITOR_ACCOUNT_ID_PARAM))) {
    return router.createUrlTree([PAGES_ROUTING_PATHS.children.internalServerError]);
  }

  return (
    canViewAccountDetails(permissions, global.userState()) ||
    router.createUrlTree([PAGES_ROUTING_PATHS.children.permissionDenied])
  );
};
