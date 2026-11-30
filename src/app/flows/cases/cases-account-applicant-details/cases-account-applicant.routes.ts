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
import { PERMISSIONS } from '@app/constants/permissions.constant';
import { ACCOUNT_DETAILS_FLAG } from '../cases-account-details/routing/cases-account-details-root.constant';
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

  const applicant = route.paramMap.get('applicantAccountId');
  const respondent = route.paramMap.get('respondentAccountId');
  if (!applicantRouteId(applicant) || (respondent !== null && !applicantRouteId(respondent))) {
    return router.createUrlTree([PAGES_ROUTING_PATHS.children.internalServerError]);
  }

  const canRead = permissions
    .getUniquePermissions(global.userState())
    .includes(PERMISSIONS['search-and-view-accounts']);
  return canRead || router.createUrlTree([PAGES_ROUTING_PATHS.children.permissionDenied]);
};

const loadApplicant = () =>
  import('./cases-account-applicant-details.component').then((module) => module.CasesAccountApplicantDetailsComponent);

const applicantAccountPages: Routes = [
  {
    path: 'details',
    loadComponent: loadApplicant,
    data: { title: 'Applicant account details' },
    resolve: { title: TitleResolver },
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
    children: [...applicantAccountPages, { path: 'respondent/:respondentAccountId', children: applicantAccountPages }],
  },
];
