import { accountNoteProviders, accountNoteRoute } from './account-note-route';
import { applicantNote } from './config/applicant-account-note.config';
import { ApplicantAccountChangeStore } from '../cases-account-applicant-details/stores/applicant-account-change.store';
import { ApplicantAccountChangeMapperService } from '../cases-account-applicant-details/services/applicant-account-change-mapper.service';
import { applicantAccountChangeResolver } from './resolvers/applicant-account-change.resolver';
import { applicantAccountChangeCanDeactivateGuard } from './guards/applicant-account-change-can-deactivate.guard';
import { accountChangeRouteId } from './account-change-context';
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
import { canViewAccountDetails } from '../utils/account-details-access';
import { RELEASE_1C_RM_ACCOUNT_DETAILS_FEATURE_FLAG } from '../../constants/release-1c-rm-account-details-feature-flag.constant';
import {
  APPLICANT_ACCOUNT_ID_PARAM,
  APPLICANT_ACCOUNT_ROUTE,
  APPLICANT_ACCOUNT_TAB,
} from './constants/cases-account-routing-paths.constant';
import { AccountDetailsReadService } from '../services/account-details-read.service';
import { applicantAccountDetailsResolver } from './resolvers/applicant-account-details.resolver';
import { applicantRouteId } from './applicant-route-context';

const applicantAccountGuard: CanActivateFn = async (route, state) => {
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

  if (!applicantRouteId(route.paramMap.get(APPLICANT_ACCOUNT_ID_PARAM))) {
    return router.createUrlTree([PAGES_ROUTING_PATHS.children.internalServerError]);
  }

  return (
    canViewAccountDetails(permissions, global.userState()) ||
    router.createUrlTree([PAGES_ROUTING_PATHS.children.permissionDenied])
  );
};

const loadApplicant = () =>
  import('../cases-account-applicant-details/cases-account-applicant-details.component').then(
    (module) => module.CasesAccountApplicantDetailsComponent,
  );

const loadPermissionDenied = () =>
  import('../cases-account-permission-denied/cases-account-permission-denied.component').then(
    (module) => module.CasesAccountPermissionDeniedComponent,
  );

const applicantAccountPages: Routes = [
  {
    path: 'details',
    loadComponent: loadApplicant,
    data: { title: 'Applicant account details' },
    providers: [AccountDetailsReadService],
    resolve: { title: TitleResolver, [APPLICANT_ACCOUNT_TAB]: applicantAccountDetailsResolver },
  },
  {
    path: 'applicant/change',
    data: {
      ...PRIMARY_NAV_HIDDEN_ROUTE_DATA,
      accountRoute: APPLICANT_ACCOUNT_ROUTE,
      idParam: APPLICANT_ACCOUNT_ID_PARAM,
      returnTab: APPLICANT_ACCOUNT_TAB,
      returnLinkId: 'applicant-account-change-return',
    },
    children: [
      {
        path: '',
        pathMatch: 'full',
        loadComponent: () =>
          import('../cases-account-applicant-change/cases-account-applicant-change.component').then(
            (module) => module.CasesAccountApplicantChangeComponent,
          ),
        canDeactivate: [applicantAccountChangeCanDeactivateGuard],
        runGuardsAndResolvers: (from, to) =>
          accountChangeRouteId(from, APPLICANT_ACCOUNT_ID_PARAM) !==
          accountChangeRouteId(to, APPLICANT_ACCOUNT_ID_PARAM),
        providers: [AccountDetailsReadService],
        data: { title: 'Change Applicant details', heading: 'Change Applicant details', linkText: 'Cancel' },
        resolve: { title: TitleResolver, applicantChange: applicantAccountChangeResolver },
      },
      {
        path: 'permission-denied',
        loadComponent: loadPermissionDenied,
        data: { title: 'Permission denied', heading: 'You do not have permission for this', linkText: 'Go back' },
        resolve: { title: TitleResolver },
      },
    ],
  },
  accountNoteRoute(applicantNote, loadPermissionDenied, {
    kind: 'creditor',
    returnLinkId: 'applicant-account-note-return',
  }),
];

export const casesAccountApplicantRoutes: Routes = [
  {
    path: `applicant/:${APPLICANT_ACCOUNT_ID_PARAM}`,
    providers: [
      ...accountNoteProviders(applicantNote),
      ApplicantAccountChangeStore,
      ApplicantAccountChangeMapperService,
      AccountDetailsReadService,
    ],
    canActivate: [authGuard, accountGuard],
    canActivateChild: [applicantAccountGuard],
    children: applicantAccountPages,
  },
];
