import type { ActivatedRouteSnapshot, Routes } from '@angular/router';
import { PRIMARY_NAV_HIDDEN_ROUTE_DATA } from '@app/constants/route-data.constant';
import { accountGuard } from '@hmcts/opal-frontend-common/guards/account';
import { authGuard } from '@hmcts/opal-frontend-common/guards/auth';
import { TitleResolver } from '@hmcts/opal-frontend-common/resolvers/title';
import { ApplicantAccountChangeMapperService } from '../cases-account-applicant-details/services/applicant-account-change-mapper.service';
import { ApplicantAccountChangeStore } from '../cases-account-applicant-details/stores/applicant-account-change.store';
import { MinorCreditorAccountChangeMapperService } from '../cases-account-minor-creditor-details/services/minor-creditor-account-change-mapper.service';
import { MinorCreditorAccountChangeStore } from '../cases-account-minor-creditor-details/stores/minor-creditor-account-change.store';
import { AuthorityChangeMapperService } from '../cases-account-respondent-details/services/authority-change-mapper.service';
import { RespondentAccountChangeMapperService } from '../cases-account-respondent-details/services/respondent-account-change-mapper.service';
import { AuthorityChangeStore } from '../cases-account-respondent-details/stores/authority-change.store';
import { CaseTypeChangeStore } from '../cases-account-respondent-details/stores/case-type-change.store';
import { CommentChangeStore } from '../cases-account-respondent-details/stores/comment-change.store';
import { RespondentAccountChangeStore } from '../cases-account-respondent-details/stores/respondent-account-change.store';
import { AccountDetailsReadService } from '../services/account-details-read.service';
import { accountActionOrigin, accountChangeRouteId } from './account-change-context';
import { accountNoteProviders, accountNoteRoute } from './account-note-route';
import { respondentAccountTab } from './cases-account-respondent-navigation';
import { applicantNote } from './config/applicant-account-note.config';
import { minorCreditorNote } from './config/minor-creditor-account-note.config';
import { respondentNote } from './config/respondent-account-note.config';
import {
  ACCOUNT_PAGE_PATHS,
  ACCOUNT_ROLE_PATHS,
  APPLICANT_ACCOUNT_ID_PARAM,
  APPLICANT_ACCOUNT_ROUTE,
  APPLICANT_ACCOUNT_TAB,
  CREDITOR_ACCOUNT_ID_PARAM,
  MINOR_CREDITOR_ACCOUNT_ROUTE,
  MINOR_CREDITOR_ACCOUNT_TAB,
  RESPONDENT_ACCOUNT_ID_PARAM,
} from './constants/cases-account-routing-paths.constant';
import { ACCOUNT_PERMISSION_DENIED } from './constants/account-permission-denied.constant';
import { ACCOUNT_PAGE_TITLES } from './constants/cases-account-routing-titles.constant';
import { AUTHORITY_TAB, RESPONDENT_ACTION_TABS } from './constants/respondent-account-tabs.constant';
import { applicantAccountGuard, creditorAccountGuard } from './guards/account-view.guard';
import { applicantAccountChangeCanDeactivateGuard } from './guards/applicant-account-change-can-deactivate.guard';
import { authorityChangeCanDeactivateGuard } from './guards/authority-change-can-deactivate.guard';
import { caseTypeChangeCanDeactivateGuard } from './guards/case-type-change-can-deactivate.guard';
import { commentChangeCanDeactivateGuard } from './guards/comment-change-can-deactivate.guard';
import { minorCreditorAccountChangeCanDeactivateGuard } from './guards/minor-creditor-account-change-can-deactivate.guard';
import { respondentAccountChangeCanDeactivateGuard } from './guards/respondent-account-change-can-deactivate.guard';
import { respondentAccountDetailsGuard, respondentTabPermissionGuard } from './guards/respondent-account-details.guard';
import { applicantAccountChangeResolver } from './resolvers/applicant-account-change.resolver';
import { applicantAccountDetailsResolver } from './resolvers/applicant-account-details.resolver';
import { authorityChangeResolver } from './resolvers/authority-change.resolver';
import { caseTypeChangeResolver } from './resolvers/case-type-change.resolver';
import { commentChangeResolver } from './resolvers/comment-change.resolver';
import { majorCreditorAccountDetailsResolver } from './resolvers/major-creditor-account-details.resolver';
import { minorCreditorAccountChangeResolver } from './resolvers/minor-creditor-account-change.resolver';
import { minorCreditorAccountDetailsResolver } from './resolvers/minor-creditor-account-details.resolver';
import { respondentAccountChangeResolver } from './resolvers/respondent-account-change.resolver';
import { respondentAccountDetailsResolver } from './resolvers/respondent-account-details.resolver';

const loadRespondentPermissionDenied = () =>
  import('../cases-account-respondent-permission-denied/cases-account-respondent-permission-denied.component').then(
    (module) => module.CasesAccountRespondentPermissionDeniedComponent,
  );

const loadApplicant = () =>
  import('../cases-account-applicant-details/cases-account-applicant-details.component').then(
    (module) => module.CasesAccountApplicantDetailsComponent,
  );

const loadPermissionDenied = () =>
  import('../cases-account-permission-denied/cases-account-permission-denied.component').then(
    (module) => module.CasesAccountPermissionDeniedComponent,
  );

const loadMinorCreditor = () =>
  import('../cases-account-minor-creditor-details/cases-account-minor-creditor-details.component').then(
    (module) => module.CasesAccountMinorCreditorDetailsComponent,
  );

const loadMajorCreditor = () =>
  import('../cases-account-major-creditor-details/cases-account-major-creditor-details.component').then(
    (module) => module.CasesAccountMajorCreditorDetailsComponent,
  );

function respondentChanged(from: ActivatedRouteSnapshot, to: ActivatedRouteSnapshot): boolean {
  return (
    from.parent?.paramMap.get(RESPONDENT_ACCOUNT_ID_PARAM) !== to.parent?.paramMap.get(RESPONDENT_ACCOUNT_ID_PARAM)
  );
}

export const routing: Routes = [
  {
    path: `${ACCOUNT_ROLE_PATHS.respondent}/:${RESPONDENT_ACCOUNT_ID_PARAM}`,
    providers: [
      ...accountNoteProviders(respondentNote),
      RespondentAccountChangeStore,
      RespondentAccountChangeMapperService,
      AuthorityChangeStore,
      CaseTypeChangeStore,
      CommentChangeStore,
      AuthorityChangeMapperService,
      AccountDetailsReadService,
    ],
    data: PRIMARY_NAV_HIDDEN_ROUTE_DATA,
    canActivate: [authGuard, accountGuard, respondentAccountDetailsGuard],
    canActivateChild: [respondentAccountDetailsGuard],
    children: [
      {
        path: ACCOUNT_PAGE_PATHS.details,
        data: { title: ACCOUNT_PAGE_TITLES.respondent },
        providers: [AccountDetailsReadService],
        resolve: { title: TitleResolver, respondentDetails: respondentAccountDetailsResolver },
        children: [
          {
            path: '',
            loadComponent: () =>
              import('../cases-account-respondent-details/cases-account-respondent-details.component').then(
                (module) => module.CasesAccountRespondentDetailsComponent,
              ),
            canActivate: [respondentTabPermissionGuard],
            runGuardsAndResolvers: (from, to) =>
              respondentAccountTab(from.fragment) !== respondentAccountTab(to.fragment) || respondentChanged(from, to),
          },
        ],
      },
      {
        path: ACCOUNT_PAGE_PATHS.respondentChange,
        loadComponent: () =>
          import('../cases-account-respondent-change/cases-account-respondent-change.component').then(
            (module) => module.CasesAccountRespondentChangeComponent,
          ),
        canDeactivate: [respondentAccountChangeCanDeactivateGuard],
        runGuardsAndResolvers: respondentChanged,
        providers: [AccountDetailsReadService],
        data: {
          title: ACCOUNT_PAGE_TITLES.respondentChange,
          actionHeading: ACCOUNT_PAGE_TITLES.respondentChange,
          returnTab: 'respondent',
        },
        resolve: { title: TitleResolver, respondentChange: respondentAccountChangeResolver },
      },
      {
        path: ACCOUNT_PAGE_PATHS.respondentChange + '/' + ACCOUNT_PAGE_PATHS.permissionDenied,
        loadComponent: loadRespondentPermissionDenied,
        data: { ...ACCOUNT_PERMISSION_DENIED, returnTab: 'respondent' },
        resolve: { title: TitleResolver },
      },
      {
        path: ACCOUNT_PAGE_PATHS.authorityChange,
        loadComponent: () =>
          import('../cases-account-authority-change/cases-account-authority-change.component').then(
            (module) => module.CasesAccountAuthorityChangeComponent,
          ),
        providers: [AccountDetailsReadService],
        canDeactivate: [authorityChangeCanDeactivateGuard],
        runGuardsAndResolvers: respondentChanged,
        data: { title: ACCOUNT_PAGE_TITLES.authorityChange, returnTab: AUTHORITY_TAB },
        resolve: { title: TitleResolver, authorityChange: authorityChangeResolver },
      },
      {
        path: ACCOUNT_PAGE_PATHS.authorityChange + '/' + ACCOUNT_PAGE_PATHS.permissionDenied,
        loadComponent: loadRespondentPermissionDenied,
        data: { ...ACCOUNT_PERMISSION_DENIED, returnTab: AUTHORITY_TAB },
        resolve: { title: TitleResolver },
      },
      accountNoteRoute(respondentNote, loadRespondentPermissionDenied, { kind: 'respondent' }),
      {
        path: ACCOUNT_PAGE_PATHS.caseTypeChange,
        loadComponent: () =>
          import('../cases-account-case-type-change/cases-account-case-type-change.component').then(
            (module) => module.CasesAccountCaseTypeChangeComponent,
          ),
        providers: [AccountDetailsReadService],
        canDeactivate: [caseTypeChangeCanDeactivateGuard],
        runGuardsAndResolvers: respondentChanged,
        data: { title: ACCOUNT_PAGE_TITLES.caseTypeChange },
        resolve: { title: TitleResolver, caseTypeChange: caseTypeChangeResolver },
      },
      {
        path: ACCOUNT_PAGE_PATHS.caseTypeChange + '/' + ACCOUNT_PAGE_PATHS.permissionDenied,
        loadComponent: loadRespondentPermissionDenied,
        data: ACCOUNT_PERMISSION_DENIED,
        resolve: { title: TitleResolver, returnTab: () => accountActionOrigin(RESPONDENT_ACTION_TABS) },
      },
      {
        path: ACCOUNT_PAGE_PATHS.commentChange,
        loadComponent: () =>
          import('../cases-account-comment-change/cases-account-comment-change.component').then(
            (module) => module.CasesAccountCommentChangeComponent,
          ),
        providers: [AccountDetailsReadService],
        canDeactivate: [commentChangeCanDeactivateGuard],
        runGuardsAndResolvers: respondentChanged,
        data: { title: ACCOUNT_PAGE_TITLES.commentChange },
        resolve: { title: TitleResolver, commentChange: commentChangeResolver },
      },
      {
        path: ACCOUNT_PAGE_PATHS.commentChange + '/' + ACCOUNT_PAGE_PATHS.permissionDenied,
        loadComponent: loadRespondentPermissionDenied,
        data: ACCOUNT_PERMISSION_DENIED,
        resolve: { title: TitleResolver },
      },
    ],
  },
  {
    path: `${ACCOUNT_ROLE_PATHS.applicant}/:${APPLICANT_ACCOUNT_ID_PARAM}`,
    providers: [
      ...accountNoteProviders(applicantNote),
      ApplicantAccountChangeStore,
      ApplicantAccountChangeMapperService,
      AccountDetailsReadService,
    ],
    canActivate: [authGuard, accountGuard],
    canActivateChild: [applicantAccountGuard],
    children: [
      {
        path: ACCOUNT_PAGE_PATHS.details,
        loadComponent: loadApplicant,
        data: { title: ACCOUNT_PAGE_TITLES.applicant },
        providers: [AccountDetailsReadService],
        resolve: { title: TitleResolver, [APPLICANT_ACCOUNT_TAB]: applicantAccountDetailsResolver },
      },
      {
        path: ACCOUNT_PAGE_PATHS.applicantChange,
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
            data: {
              title: ACCOUNT_PAGE_TITLES.applicantChange,
              heading: ACCOUNT_PAGE_TITLES.applicantChange,
              linkText: 'Cancel',
            },
            resolve: { title: TitleResolver, applicantChange: applicantAccountChangeResolver },
          },
          {
            path: ACCOUNT_PAGE_PATHS.permissionDenied,
            loadComponent: loadPermissionDenied,
            data: ACCOUNT_PERMISSION_DENIED,
            resolve: { title: TitleResolver },
          },
        ],
      },
      accountNoteRoute(applicantNote, loadPermissionDenied, {
        kind: 'creditor',
        returnLinkId: 'applicant-account-note-return',
      }),
    ],
  },
  {
    path: `${ACCOUNT_ROLE_PATHS.minorCreditor}/:${CREDITOR_ACCOUNT_ID_PARAM}`,
    providers: [
      ...accountNoteProviders(minorCreditorNote),
      MinorCreditorAccountChangeStore,
      MinorCreditorAccountChangeMapperService,
      AccountDetailsReadService,
    ],
    canActivate: [authGuard, accountGuard],
    canActivateChild: [creditorAccountGuard],
    children: [
      {
        path: ACCOUNT_PAGE_PATHS.details,
        loadComponent: loadMinorCreditor,
        data: { title: ACCOUNT_PAGE_TITLES.minorCreditor },
        providers: [AccountDetailsReadService],
        resolve: { title: TitleResolver, [MINOR_CREDITOR_ACCOUNT_TAB]: minorCreditorAccountDetailsResolver },
      },
      {
        path: ACCOUNT_PAGE_PATHS.creditorChange,
        data: {
          ...PRIMARY_NAV_HIDDEN_ROUTE_DATA,
          accountRoute: MINOR_CREDITOR_ACCOUNT_ROUTE,
          idParam: CREDITOR_ACCOUNT_ID_PARAM,
          returnTab: MINOR_CREDITOR_ACCOUNT_TAB,
          returnLinkId: 'minor-creditor-account-change-return',
        },
        children: [
          {
            path: '',
            pathMatch: 'full',
            loadComponent: () =>
              import('../cases-account-minor-creditor-change/cases-account-minor-creditor-change.component').then(
                (module) => module.CasesAccountMinorCreditorChangeComponent,
              ),
            canDeactivate: [minorCreditorAccountChangeCanDeactivateGuard],
            runGuardsAndResolvers: (from, to) =>
              accountChangeRouteId(from, CREDITOR_ACCOUNT_ID_PARAM) !==
              accountChangeRouteId(to, CREDITOR_ACCOUNT_ID_PARAM),
            providers: [AccountDetailsReadService],
            data: { title: ACCOUNT_PAGE_TITLES.creditorChange },
            resolve: { title: TitleResolver, minorCreditorChange: minorCreditorAccountChangeResolver },
          },
          {
            path: ACCOUNT_PAGE_PATHS.permissionDenied,
            loadComponent: loadPermissionDenied,
            data: ACCOUNT_PERMISSION_DENIED,
            resolve: { title: TitleResolver },
          },
        ],
      },
      accountNoteRoute(minorCreditorNote, loadPermissionDenied, {
        kind: 'creditor',
        returnLinkId: 'minor-creditor-account-note-return',
      }),
    ],
  },
  {
    path: `${ACCOUNT_ROLE_PATHS.majorCreditor}/:${CREDITOR_ACCOUNT_ID_PARAM}`,
    canActivate: [authGuard, accountGuard],
    canActivateChild: [creditorAccountGuard],
    children: [
      {
        path: ACCOUNT_PAGE_PATHS.details,
        loadComponent: loadMajorCreditor,
        data: { title: ACCOUNT_PAGE_TITLES.majorCreditor },
        providers: [AccountDetailsReadService],
        resolve: { title: TitleResolver, creditor: majorCreditorAccountDetailsResolver },
      },
    ],
  },
];
