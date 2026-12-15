import { createAccountChangePermissionGuard } from '../../routing/account-change-permission.guard';
import { MINOR_CREDITOR_ACCOUNT_ROUTE } from '../../routing/cases-account-details-root.constant';
import { creditorAccountGuard } from '../../routing/creditor-account.guard';
import type { Routes } from '@angular/router';
import { PRIMARY_NAV_HIDDEN_ROUTE_DATA } from '@app/constants/route-data.constant';
import { accountGuard } from '@hmcts/opal-frontend-common/guards/account';
import { authGuard } from '@hmcts/opal-frontend-common/guards/auth';
import { TitleResolver } from '@hmcts/opal-frontend-common/resolvers/title';
import { AccountDetailsReadService } from '../../services/account-details-read.service';
import { minorCreditorAccountDetailsResolver } from './minor-creditor-account-details.resolver';

const loadMinorCreditor = () =>
  import('../cases-account-minor-creditor-details.component').then(
    (module) => module.CasesAccountMinorCreditorDetailsComponent,
  );

const changeGuard = createAccountChangePermissionGuard({
  idParam: 'creditorAccountId',
  accountRoute: MINOR_CREDITOR_ACCOUNT_ROUTE,
  entity: 'creditor',
  header: (maintenance, id) => maintenance.getMinorCreditorAccountHeaderSummary(id),
});
const loadChange = () =>
  import('../../components/account-details-change-placeholder/account-details-change-placeholder.component').then(
    (module) => module.AccountDetailsChangePlaceholderComponent,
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
    path: 'creditor/change',
    data: {
      ...PRIMARY_NAV_HIDDEN_ROUTE_DATA,
      accountRoute: MINOR_CREDITOR_ACCOUNT_ROUTE,
      idParam: 'creditorAccountId',
      returnTab: 'creditor',
      returnLinkId: 'minor-creditor-account-change-return',
    },
    children: [
      {
        path: '',
        pathMatch: 'full',
        loadComponent: loadChange,
        canActivate: [changeGuard],
        providers: [AccountDetailsReadService],
        data: { title: 'Change Minor creditor details', heading: 'Change Minor creditor details', linkText: 'Cancel' },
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
    loadComponent: loadMinorCreditor,
    data: { ...PRIMARY_NAV_HIDDEN_ROUTE_DATA, title: 'Add account note', note: true },
    resolve: { title: TitleResolver },
  },
];

export const casesAccountMinorCreditorRoutes: Routes = [
  {
    path: 'minor-creditor/:creditorAccountId',
    canActivate: [authGuard, accountGuard],
    canActivateChild: [creditorAccountGuard],
    children: minorCreditorAccountPages,
  },
];
