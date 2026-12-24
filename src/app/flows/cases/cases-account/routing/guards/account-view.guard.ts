import { creditorRouteId } from '../creditor-route-id';
import { applicantRouteId } from '../applicant-route-context';
import { isPlatformServer } from '@angular/common';
import { inject, PLATFORM_ID } from '@angular/core';
import { type CanActivateFn, Router } from '@angular/router';
import { resolveFeatureFlagGuard } from '@hmcts/opal-frontend-common/guards/feature-flag';
import { PAGES_ROUTING_PATHS } from '@hmcts/opal-frontend-common/pages/routing/constants';
import { PermissionsService } from '@hmcts/opal-frontend-common/services/permissions-service';
import { GlobalStore } from '@hmcts/opal-frontend-common/stores/global';
import { canViewAccountDetails } from '../../utils/account-details-access';
import { RELEASE_1C_RM_ACCOUNT_DETAILS_FEATURE_FLAG } from '../../../constants/release-1c-rm-account-details-feature-flag.constant';
import {
  APPLICANT_ACCOUNT_ID_PARAM,
  CREDITOR_ACCOUNT_ID_PARAM,
} from '../constants/cases-account-routing-paths.constant';

function createAccountViewGuard(idParam: string, parseId: (raw: string | null) => number | null): CanActivateFn {
  return async (route, state) => {
    const router = inject(Router);
    const global = inject(GlobalStore);
    const permissions = inject(PermissionsService);
    const server = isPlatformServer(inject(PLATFORM_ID));
    const flags: Record<string, unknown> = global.featureFlags();
    const enabled = server
      ? flags[RELEASE_1C_RM_ACCOUNT_DETAILS_FEATURE_FLAG]
      : await resolveFeatureFlagGuard(RELEASE_1C_RM_ACCOUNT_DETAILS_FEATURE_FLAG, route, state);
    if (server && enabled === undefined) return false;
    if (enabled !== true) return router.createUrlTree([PAGES_ROUTING_PATHS.children.accessDenied]);

    if (!parseId(route.paramMap.get(idParam))) {
      return router.createUrlTree([PAGES_ROUTING_PATHS.children.internalServerError]);
    }

    return (
      canViewAccountDetails(permissions, global.userState()) ||
      router.createUrlTree([PAGES_ROUTING_PATHS.children.permissionDenied])
    );
  };
}

export const applicantAccountGuard = createAccountViewGuard(APPLICANT_ACCOUNT_ID_PARAM, applicantRouteId);
export const creditorAccountGuard = createAccountViewGuard(CREDITOR_ACCOUNT_ID_PARAM, creditorRouteId);
