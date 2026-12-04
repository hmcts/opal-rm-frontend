import { Routes } from '@angular/router';
import { PRIMARY_NAV_HIDDEN_ROUTE_DATA } from '@app/constants/route-data.constant';
import { accountGuard } from '@hmcts/opal-frontend-common/guards/account';
import { authGuard } from '@hmcts/opal-frontend-common/guards/auth';
import { TitleResolver } from '@hmcts/opal-frontend-common/resolvers/title';
import { respondentAccountDetailsGuard, respondentTabPermissionGuard } from './respondent-account-details.guard';

const loadPlaceholder = () =>
  import('../components/respondent-account-action-placeholder/respondent-account-action-placeholder.component').then(
    (module) => module.RespondentAccountActionPlaceholderComponent,
  );

export const casesAccountRespondentRoutes: Routes = [
  {
    path: 'respondent/:respondentAccountId',
    data: PRIMARY_NAV_HIDDEN_ROUTE_DATA,
    canActivate: [authGuard, accountGuard, respondentAccountDetailsGuard],
    canActivateChild: [respondentAccountDetailsGuard],
    children: [
      {
        path: 'details',
        loadComponent: () =>
          import('../cases-account-respondent-details.component').then(
            (module) => module.CasesAccountRespondentDetailsComponent,
          ),
        canActivate: [respondentTabPermissionGuard],
        runGuardsAndResolvers: (from, to) =>
          (from.fragment === 'respondent') !== (to.fragment === 'respondent') ||
          from.parent?.paramMap.get('respondentAccountId') !== to.parent?.paramMap.get('respondentAccountId'),
        data: { title: 'Respondent account details' },
        resolve: { title: TitleResolver },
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
