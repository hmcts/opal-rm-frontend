import { createAccountChangePermissionGuard } from '../../routing/account-change-permission.guard';
import { APPLICANT_ACCOUNT_ROUTE } from '../../routing/cases-account-details-root.constant';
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
    canViewAccountDetails(permissions, global.userState()) ||
    router.createUrlTree([PAGES_ROUTING_PATHS.children.permissionDenied])
  );
};

const loadApplicant = () =>
  import('../cases-account-applicant-details.component').then((module) => module.CasesAccountApplicantDetailsComponent);

const changeGuard = createAccountChangePermissionGuard({
  idParam: 'applicantAccountId',
  accountRoute: APPLICANT_ACCOUNT_ROUTE,
  entity: 'applicant',
  header: (maintenance, id) => maintenance.getApplicantAccountHeaderSummary(id),
});
const loadChange = () =>
  import('../../components/account-details-change-placeholder/account-details-change-placeholder.component').then(
    (module) => module.AccountDetailsChangePlaceholderComponent,
  );

const applicantAccountPages: Routes = [
  {
    path: 'details',
    loadComponent: loadApplicant,
    data: { title: 'Applicant account details' },
    providers: [AccountDetailsReadService],
    resolve: { title: TitleResolver, applicant: applicantAccountDetailsResolver },
  },
  {
    path: 'applicant/change',
    data: {
      ...PRIMARY_NAV_HIDDEN_ROUTE_DATA,
      accountRoute: APPLICANT_ACCOUNT_ROUTE,
      idParam: 'applicantAccountId',
      returnTab: 'applicant',
      returnLinkId: 'applicant-account-change-return',
    },
    children: [
      {
        path: '',
        pathMatch: 'full',
        loadComponent: loadChange,
        canActivate: [changeGuard],
        providers: [AccountDetailsReadService],
        data: { title: 'Change Applicant details', heading: 'Change Applicant details', linkText: 'Cancel' },
        resolve: { title: TitleResolver },
      },
      {
        path: 'permission-denied',
        loadComponent: loadChange,
        data: { title: 'Permission denied', heading: 'You do not have permission for this', linkText: 'Go back' },
        resolve: { title: TitleResolver },
      },
    ],
  },
  {
    path: 'note/add',
    loadComponent: loadApplicant,
    data: { ...PRIMARY_NAV_HIDDEN_ROUTE_DATA, title: 'Add account note', note: true },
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
