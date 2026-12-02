import { isPlatformServer } from '@angular/common';
import { inject, PLATFORM_ID } from '@angular/core';
import { type CanActivateFn, Router, type Routes } from '@angular/router';
import { PRIMARY_NAV_HIDDEN_ROUTE_DATA } from '@app/constants/route-data.constant';
import { accountGuard } from '@hmcts/opal-frontend-common/guards/account';
import { authGuard } from '@hmcts/opal-frontend-common/guards/auth';
import { resolveFeatureFlagGuard } from '@hmcts/opal-frontend-common/guards/feature-flag';
import { PAGES_ROUTING_PATHS } from '@hmcts/opal-frontend-common/pages/routing/constants';
import { TitleResolver } from '@hmcts/opal-frontend-common/resolvers/title';
import { PermissionsService } from '@hmcts/opal-frontend-common/services/permissions-service';
import { GlobalStore } from '@hmcts/opal-frontend-common/stores/global';
import { canViewAccountDetails } from '../../utils/account-details-access';
import { ACCOUNT_DETAILS_FLAG } from '../../routing/cases-account-details-root.constant';
import { AccountDetailsReadService } from '../../services/account-details-read.service';
import { minorCreditorAccountDetailsResolver } from './minor-creditor-account-details.resolver';
import { minorCreditorRouteId } from './minor-creditor-route-context';

const minorCreditorAccountGuard: CanActivateFn = async (route, state) => {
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

  if (!minorCreditorRouteId(route.paramMap.get('creditorAccountId'))) {
    return router.createUrlTree([PAGES_ROUTING_PATHS.children.internalServerError]);
  }

  return (
    canViewAccountDetails(permissions, global.userState()) ||
    router.createUrlTree([PAGES_ROUTING_PATHS.children.permissionDenied])
  );
};

const loadMinorCreditor = () =>
  import('../cases-account-minor-creditor-details.component').then(
    (module) => module.CasesAccountMinorCreditorDetailsComponent,
  );

const minorCreditorAccountPages: Routes = [
  {
    path: 'details',
    loadComponent: loadMinorCreditor,
    data: { title: 'Minor creditor account details' },
    providers: [AccountDetailsReadService],
    resolve: { title: TitleResolver, creditor: minorCreditorAccountDetailsResolver },
  },
  {
    path: 'note/add',
    loadComponent: loadMinorCreditor,
    data: { ...PRIMARY_NAV_HIDDEN_ROUTE_DATA, title: 'Add account note', note: true },
    resolve: { title: TitleResolver },
  },
];

export const casesAccountMinorCreditorRoutes: Routes = [
  {
    path: 'minor-creditor/:creditorAccountId',
    canActivate: [authGuard, accountGuard],
    canActivateChild: [minorCreditorAccountGuard],
    children: minorCreditorAccountPages,
  },
];
