import { APPLICANT_OVERVIEW_ROUTE_DATA_KEY } from '@app/constants/route-data.constant';
import { isPlatformServer } from '@angular/common';
import { inject, PLATFORM_ID } from '@angular/core';
import { type CanActivateFn, Router, type Routes } from '@angular/router';
import { accountGuard } from '@hmcts/opal-frontend-common/guards/account';
import { authGuard } from '@hmcts/opal-frontend-common/guards/auth';
import { resolveFeatureFlagGuard } from '@hmcts/opal-frontend-common/guards/feature-flag';
import { PAGES_ROUTING_PATHS } from '@hmcts/opal-frontend-common/pages/routing/constants';
import { TitleResolver } from '@hmcts/opal-frontend-common/resolvers/title';
import { PermissionsService } from '@hmcts/opal-frontend-common/services/permissions-service';
import { GlobalStore } from '@hmcts/opal-frontend-common/stores/global';
import { canViewApplicantAccounts } from '../utils/applicant-account-access';
import { ACCOUNT_DETAILS_FLAG } from '../../routing/cases-account-details-root.constant';
import { AccountDetailsReadService } from '../../services/account-details-read.service';
import { applicantAccountDetailsResolver } from './applicant-account-details.resolver';
import { applicantRouteId } from './applicant-route-context';

const applicantAccountGuard: CanActivateFn = async (route, state) => {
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

  if (!applicantRouteId(route.paramMap.get('applicantAccountId'))) {
    return router.createUrlTree([PAGES_ROUTING_PATHS.children.internalServerError]);
  }

  return (
    canViewApplicantAccounts(permissions, global.userState()) ||
    router.createUrlTree([PAGES_ROUTING_PATHS.children.permissionDenied])
  );
};

const loadApplicant = () =>
  import('../cases-account-applicant-details.component').then((module) => module.CasesAccountApplicantDetailsComponent);

const applicantAccountPages: Routes = [
  {
    path: 'details',
    loadComponent: loadApplicant,
    data: { title: 'Applicant account details', [APPLICANT_OVERVIEW_ROUTE_DATA_KEY]: true },
    providers: [AccountDetailsReadService],
    resolve: { title: TitleResolver, applicant: applicantAccountDetailsResolver },
  },
  {
    path: 'note/add',
    loadComponent: loadApplicant,
    data: { title: 'Add account note', note: true },
    resolve: { title: TitleResolver },
  },
];

export const casesAccountApplicantRoutes: Routes = [
  {
    path: 'applicant/:applicantAccountId',
    canActivate: [authGuard, accountGuard],
    canActivateChild: [applicantAccountGuard],
    children: applicantAccountPages,
  },
];
