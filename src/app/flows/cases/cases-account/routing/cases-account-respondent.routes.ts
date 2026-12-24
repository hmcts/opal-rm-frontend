import { accountActionOrigin } from './account-change-context';
import { accountNoteProviders, accountNoteRoute } from './account-note-route';
import { respondentNote } from './config/respondent-account-note.config';
import { CommentChangeStore } from '../cases-account-respondent-details/stores/comment-change.store';
import { commentChangeCanDeactivateGuard } from './guards/comment-change-can-deactivate.guard';
import { commentChangeResolver } from './resolvers/comment-change.resolver';
import { CaseTypeChangeStore } from '../cases-account-respondent-details/stores/case-type-change.store';
import { caseTypeChangeCanDeactivateGuard } from './guards/case-type-change-can-deactivate.guard';
import { caseTypeChangeResolver } from './resolvers/case-type-change.resolver';
import { AuthorityChangeStore } from '../cases-account-respondent-details/stores/authority-change.store';
import { AuthorityChangeMapperService } from '../cases-account-respondent-details/services/authority-change-mapper.service';
import { authorityChangeCanDeactivateGuard } from './guards/authority-change-can-deactivate.guard';
import { authorityChangeResolver } from './resolvers/authority-change.resolver';
import { RespondentAccountChangeStore } from '../cases-account-respondent-details/stores/respondent-account-change.store';
import { RespondentAccountChangeMapperService } from '../cases-account-respondent-details/services/respondent-account-change-mapper.service';
import { respondentAccountChangeCanDeactivateGuard } from './guards/respondent-account-change-can-deactivate.guard';
import { AUTHORITY_TAB, RESPONDENT_ACTION_TABS } from './constants/respondent-account-tabs.constant';
import {
  CASE_TYPE_SEGMENT,
  COMMENT_SEGMENT,
  RESPONDENT_ACCOUNT_ID_PARAM,
} from './constants/cases-account-routing-paths.constant';
import { respondentAccountTab } from './cases-account-respondent-navigation';
import { Routes } from '@angular/router';
import { PRIMARY_NAV_HIDDEN_ROUTE_DATA } from '@app/constants/route-data.constant';
import { accountGuard } from '@hmcts/opal-frontend-common/guards/account';
import { authGuard } from '@hmcts/opal-frontend-common/guards/auth';
import { TitleResolver } from '@hmcts/opal-frontend-common/resolvers/title';
import { respondentAccountDetailsGuard, respondentTabPermissionGuard } from './guards/respondent-account-details.guard';
import { AccountDetailsReadService } from '../services/account-details-read.service';
import { respondentAccountDetailsResolver } from './resolvers/respondent-account-details.resolver';
import { respondentAccountChangeResolver } from './resolvers/respondent-account-change.resolver';

const loadRespondentPermissionDenied = () =>
  import('../cases-account-respondent-permission-denied/cases-account-respondent-permission-denied.component').then(
    (module) => module.CasesAccountRespondentPermissionDeniedComponent,
  );

export const casesAccountRespondentRoutes: Routes = [
  {
    path: `respondent/:${RESPONDENT_ACCOUNT_ID_PARAM}`,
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
        path: 'details',
        data: { title: 'Respondent account details' },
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
              respondentAccountTab(from.fragment) !== respondentAccountTab(to.fragment) ||
              from.parent?.paramMap.get(RESPONDENT_ACCOUNT_ID_PARAM) !==
                to.parent?.paramMap.get(RESPONDENT_ACCOUNT_ID_PARAM),
          },
        ],
      },
      {
        path: 'respondent/change',
        loadComponent: () =>
          import('../cases-account-respondent-change/cases-account-respondent-change.component').then(
            (module) => module.CasesAccountRespondentChangeComponent,
          ),
        canDeactivate: [respondentAccountChangeCanDeactivateGuard],
        runGuardsAndResolvers: (from, to) =>
          from.parent?.paramMap.get(RESPONDENT_ACCOUNT_ID_PARAM) !==
          to.parent?.paramMap.get(RESPONDENT_ACCOUNT_ID_PARAM),
        providers: [AccountDetailsReadService],
        data: {
          title: 'Change Respondent details',
          actionHeading: 'Change Respondent details',
          returnTab: 'respondent',
        },
        resolve: { title: TitleResolver, respondentChange: respondentAccountChangeResolver },
      },
      {
        path: 'respondent/change/permission-denied',
        loadComponent: loadRespondentPermissionDenied,
        data: {
          title: 'Permission denied',
          actionHeading: 'You do not have permission for this',
          returnTab: 'respondent',
          cancelText: 'Go back',
        },
        resolve: { title: TitleResolver },
      },
      {
        path: 'authority/change',
        loadComponent: () =>
          import('../cases-account-authority-change/cases-account-authority-change.component').then(
            (module) => module.CasesAccountAuthorityChangeComponent,
          ),
        providers: [AccountDetailsReadService],
        canDeactivate: [authorityChangeCanDeactivateGuard],
        runGuardsAndResolvers: (from, to) =>
          from.parent?.paramMap.get(RESPONDENT_ACCOUNT_ID_PARAM) !==
          to.parent?.paramMap.get(RESPONDENT_ACCOUNT_ID_PARAM),
        data: { title: 'Change Central authority details', returnTab: AUTHORITY_TAB },
        resolve: { title: TitleResolver, authorityChange: authorityChangeResolver },
      },
      {
        path: 'authority/change/permission-denied',
        loadComponent: loadRespondentPermissionDenied,
        data: {
          title: 'Permission denied',
          actionHeading: 'You do not have permission for this',
          returnTab: AUTHORITY_TAB,
          cancelText: 'Go back',
        },
        resolve: { title: TitleResolver },
      },
      accountNoteRoute(respondentNote, loadRespondentPermissionDenied, { kind: 'respondent' }),
      {
        path: `${CASE_TYPE_SEGMENT}/change`,
        loadComponent: () =>
          import('../cases-account-case-type-change/cases-account-case-type-change.component').then(
            (module) => module.CasesAccountCaseTypeChangeComponent,
          ),
        providers: [AccountDetailsReadService],
        canDeactivate: [caseTypeChangeCanDeactivateGuard],
        runGuardsAndResolvers: (from, to) =>
          from.parent?.paramMap.get(RESPONDENT_ACCOUNT_ID_PARAM) !==
          to.parent?.paramMap.get(RESPONDENT_ACCOUNT_ID_PARAM),
        data: { title: 'Change case type' },
        resolve: { title: TitleResolver, caseTypeChange: caseTypeChangeResolver },
      },
      {
        path: `${CASE_TYPE_SEGMENT}/change/permission-denied`,
        loadComponent: loadRespondentPermissionDenied,
        data: {
          title: 'Permission denied',
          actionHeading: 'You do not have permission for this',
          cancelText: 'Go back',
        },
        resolve: { title: TitleResolver, returnTab: () => accountActionOrigin(RESPONDENT_ACTION_TABS) },
      },
      {
        path: `${COMMENT_SEGMENT}/change`,
        loadComponent: () =>
          import('../cases-account-comment-change/cases-account-comment-change.component').then(
            (module) => module.CasesAccountCommentChangeComponent,
          ),
        providers: [AccountDetailsReadService],
        canDeactivate: [commentChangeCanDeactivateGuard],
        runGuardsAndResolvers: (from, to) =>
          from.parent?.paramMap.get(RESPONDENT_ACCOUNT_ID_PARAM) !==
          to.parent?.paramMap.get(RESPONDENT_ACCOUNT_ID_PARAM),
        data: { title: 'Add or change comment' },
        resolve: { title: TitleResolver, commentChange: commentChangeResolver },
      },
      {
        path: `${COMMENT_SEGMENT}/change/permission-denied`,
        loadComponent: loadRespondentPermissionDenied,
        data: {
          title: 'Permission denied',
          actionHeading: 'You do not have permission for this',
          cancelText: 'Go back',
        },
        resolve: { title: TitleResolver },
      },
    ],
  },
];
