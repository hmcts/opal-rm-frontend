import { creditorAccountGuard } from './guards/creditor-account.guard';
import type { Routes } from '@angular/router';
import { accountGuard } from '@hmcts/opal-frontend-common/guards/account';
import { authGuard } from '@hmcts/opal-frontend-common/guards/auth';
import { TitleResolver } from '@hmcts/opal-frontend-common/resolvers/title';
import { AccountDetailsReadService } from '../services/account-details-read.service';
import { majorCreditorAccountDetailsResolver } from './resolvers/major-creditor-account-details.resolver';

const loadMajorCreditor = () =>
  import('../cases-account-major-creditor-details/cases-account-major-creditor-details.component').then(
    (module) => module.CasesAccountMajorCreditorDetailsComponent,
  );

const majorCreditorAccountPages: Routes = [
  {
    path: 'details',
    loadComponent: loadMajorCreditor,
    data: { title: 'Major creditor account details' },
    providers: [AccountDetailsReadService],
    resolve: { title: TitleResolver, creditor: majorCreditorAccountDetailsResolver },
  },
];

export const casesAccountMajorCreditorRoutes: Routes = [
  {
    path: 'major-creditor/:creditorAccountId',
    canActivate: [authGuard, accountGuard],
    canActivateChild: [creditorAccountGuard],
    children: majorCreditorAccountPages,
  },
];
