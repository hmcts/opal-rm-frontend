import { RespondentAccountChangeStore } from '../stores/respondent-account-change.store';
import { RespondentAccountChangeMapperService } from '../services/respondent-account-change-mapper.service';
import { respondentAccountChangeCanDeactivateGuard } from './respondent-account-change-can-deactivate.guard';
import { respondentAccountTab } from './cases-account-respondent-navigation';
import { Routes } from '@angular/router';
import { PRIMARY_NAV_HIDDEN_ROUTE_DATA } from '@app/constants/route-data.constant';
import { accountGuard } from '@hmcts/opal-frontend-common/guards/account';
import { authGuard } from '@hmcts/opal-frontend-common/guards/auth';
import { TitleResolver } from '@hmcts/opal-frontend-common/resolvers/title';
import {
  authorityChangePermissionGuard,
  respondentAccountDetailsGuard,
  respondentTabPermissionGuard,
} from './respondent-account-details.guard';

import { AccountDetailsReadService } from '../../services/account-details-read.service';
import { respondentAccountDetailsResolver } from './respondent-account-details.resolver';
import { respondentAccountChangeResolver } from './respondent-account-change.resolver';

const loadPlaceholder = () =>
  import('../components/respondent-account-action-placeholder/respondent-account-action-placeholder.component').then(
    (module) => module.RespondentAccountActionPlaceholderComponent,
  );

export const casesAccountRespondentRoutes: Routes = [
  {
    path: 'respondent/:respondentAccountId',
    providers: [RespondentAccountChangeStore, RespondentAccountChangeMapperService, AccountDetailsReadService],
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
              import('../cases-account-respondent-details.component').then(
                (module) => module.CasesAccountRespondentDetailsComponent,
              ),
            canActivate: [respondentTabPermissionGuard],
            runGuardsAndResolvers: (from, to) =>
              respondentAccountTab(from.fragment) !== respondentAccountTab(to.fragment) ||
              from.parent?.paramMap.get('respondentAccountId') !== to.parent?.paramMap.get('respondentAccountId'),
          },
        ],
      },
      {
        path: 'respondent/change',
        loadComponent: () =>
          import('../components/cases-account-respondent-change/cases-account-respondent-change.component').then(
            (module) => module.CasesAccountRespondentChangeComponent,
          ),
        canDeactivate: [respondentAccountChangeCanDeactivateGuard],
        runGuardsAndResolvers: (from, to) =>
          from.parent?.paramMap.get('respondentAccountId') !== to.parent?.paramMap.get('respondentAccountId'),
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
        loadComponent: loadPlaceholder,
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
        loadComponent: loadPlaceholder,
        providers: [AccountDetailsReadService],
        canActivate: [authorityChangePermissionGuard],
        data: {
          title: 'Change Central authority details',
          actionHeading: 'Change Central authority details',
          returnTab: 'authority',
        },
        resolve: { title: TitleResolver },
      },
      {
        path: 'authority/change/permission-denied',
        loadComponent: loadPlaceholder,
        data: {
          title: 'Permission denied',
          actionHeading: 'You do not have permission for this',
          returnTab: 'authority',
          cancelText: 'Go back',
        },
        resolve: { title: TitleResolver },
      },
      {
        path: 'note/add',
        loadComponent: loadPlaceholder,
        data: { title: 'Add account note', actionHeading: 'Add account note' },
        resolve: { title: TitleResolver },
      },
      {
        path: 'case-type/change',
        loadComponent: loadPlaceholder,
        data: { title: 'Change case type', actionHeading: 'Change case type' },
        resolve: { title: TitleResolver },
      },
      {
        path: 'comment/change',
        loadComponent: loadPlaceholder,
        data: { title: 'Add or change comment', actionHeading: 'Add or change comment', comment: true },
        resolve: { title: TitleResolver },
      },
    ],
  },
];
