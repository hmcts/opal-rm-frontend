import { accountNoteProviders, accountNoteRoute } from '../../routing/account-note-add.routes';
import { minorCreditorNote } from './minor-creditor-account-note.config';
import { accountChangeRouteId } from '../../routing/account-change-context';
import { minorCreditorAccountChangeCanDeactivateGuard } from './minor-creditor-account-change-can-deactivate.guard';
import { minorCreditorAccountChangeResolver } from './minor-creditor-account-change.resolver';
import { MinorCreditorAccountChangeMapperService } from '../services/minor-creditor-account-change-mapper.service';
import { MinorCreditorAccountChangeStore } from '../stores/minor-creditor-account-change.store';
import {
  MINOR_CREDITOR_ACCOUNT_ROUTE,
  MINOR_CREDITOR_ACCOUNT_TAB,
  MINOR_CREDITOR_ACCOUNT_ID_PARAM,
} from '../../routing/cases-account-details-root.constant';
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

const loadPermissionDenied = () =>
  import('../../cases-account-permission-denied/cases-account-permission-denied.component').then(
    (module) => module.CasesAccountPermissionDeniedComponent,
  );

const minorCreditorAccountPages: Routes = [
  {
    path: 'details',
    loadComponent: loadMinorCreditor,
    data: { title: 'Minor creditor account details' },
    providers: [AccountDetailsReadService],
    resolve: { title: TitleResolver, [MINOR_CREDITOR_ACCOUNT_TAB]: minorCreditorAccountDetailsResolver },
  },
  {
    path: 'creditor/change',
    data: {
      ...PRIMARY_NAV_HIDDEN_ROUTE_DATA,
      accountRoute: MINOR_CREDITOR_ACCOUNT_ROUTE,
      idParam: MINOR_CREDITOR_ACCOUNT_ID_PARAM,
      returnTab: MINOR_CREDITOR_ACCOUNT_TAB,
      returnLinkId: 'minor-creditor-account-change-return',
    },
    children: [
      {
        path: '',
        pathMatch: 'full',
        loadComponent: () =>
          import('../../cases-account-minor-creditor-change/cases-account-minor-creditor-change.component').then(
            (module) => module.CasesAccountMinorCreditorChangeComponent,
          ),
        canDeactivate: [minorCreditorAccountChangeCanDeactivateGuard],
        runGuardsAndResolvers: (from, to) =>
          accountChangeRouteId(from, MINOR_CREDITOR_ACCOUNT_ID_PARAM) !==
          accountChangeRouteId(to, MINOR_CREDITOR_ACCOUNT_ID_PARAM),
        providers: [AccountDetailsReadService],
        data: { title: 'Change Minor creditor details' },
        resolve: { title: TitleResolver, minorCreditorChange: minorCreditorAccountChangeResolver },
      },
      {
        path: 'permission-denied',
        loadComponent: loadPermissionDenied,
        data: { title: 'Permission denied', heading: 'You do not have permission for this', linkText: 'Go back' },
        resolve: { title: TitleResolver },
      },
    ],
  },
  accountNoteRoute(minorCreditorNote, loadPermissionDenied, {
    kind: 'creditor',
    returnLinkId: 'minor-creditor-account-note-return',
  }),
];

export const casesAccountMinorCreditorRoutes: Routes = [
  {
    path: `minor-creditor/:${MINOR_CREDITOR_ACCOUNT_ID_PARAM}`,
    providers: [
      ...accountNoteProviders(minorCreditorNote),
      MinorCreditorAccountChangeStore,
      MinorCreditorAccountChangeMapperService,
      AccountDetailsReadService,
    ],
    canActivate: [authGuard, accountGuard],
    canActivateChild: [creditorAccountGuard],
    children: minorCreditorAccountPages,
  },
];
