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
    canActivateChild: [creditorAccountGuard],
    children: minorCreditorAccountPages,
  },
];
