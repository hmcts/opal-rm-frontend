import { ACCOUNT_PERMISSION_DENIED } from './constants/account-permission-denied.constant';
import { ACCOUNT_PAGE_TITLES } from './constants/cases-account-routing-titles.constant';
import type { Route } from '@angular/router';
import { PRIMARY_NAV_HIDDEN_ROUTE_DATA } from '@app/constants/route-data.constant';
import { TitleResolver } from '@hmcts/opal-frontend-common/resolvers/title';
import type { AccountNoteConfig } from './interfaces/account-note-config.interface';
import { AccountDetailsReadService } from '../services/account-details-read.service';
import { AccountNoteAddStore } from '../stores/account-note-add.store';
import { accountActionOrigin, accountChangeRouteId } from './account-change-context';
import { accountNoteAddCanDeactivateGuard } from './guards/account-note-add-can-deactivate.guard';
import { ACCOUNT_NOTE_CONFIG, accountNoteAddResolver } from './resolvers/account-note-add.resolver';
import { ACCOUNT_NOTE_PATH, ACCOUNT_PAGE_PATHS } from './constants/cases-account-routing-paths.constant';

export function accountNoteProviders(config: AccountNoteConfig) {
  return [{ provide: ACCOUNT_NOTE_CONFIG, useValue: config }, AccountNoteAddStore];
}

export function accountNoteRoute(
  config: AccountNoteConfig,
  loadPermissionDenied: NonNullable<Route['loadComponent']>,
  options: { kind: 'respondent' } | { kind: 'creditor'; returnLinkId: string },
): Route {
  const { accountRoute, idParam } = config;
  const creditor = options.kind === 'creditor';
  const denial = creditor
    ? { ...ACCOUNT_PERMISSION_DENIED, accountRoute, idParam, returnLinkId: options.returnLinkId }
    : ACCOUNT_PERMISSION_DENIED;
  return {
    path: ACCOUNT_NOTE_PATH,
    data: creditor ? PRIMARY_NAV_HIDDEN_ROUTE_DATA : undefined,
    children: [
      {
        path: '',
        pathMatch: 'full',
        loadComponent: () =>
          import('../cases-account-note-add/cases-account-note-add.component').then(
            (module) => module.CasesAccountNoteAddComponent,
          ),
        canDeactivate: [accountNoteAddCanDeactivateGuard],
        runGuardsAndResolvers: (from, to) => accountChangeRouteId(from, idParam) !== accountChangeRouteId(to, idParam),
        providers: [AccountDetailsReadService],
        data: { title: ACCOUNT_PAGE_TITLES.noteAdd },
        resolve: { title: TitleResolver, accountNoteAdd: accountNoteAddResolver },
      },
      {
        path: ACCOUNT_PAGE_PATHS.permissionDenied,
        loadComponent: loadPermissionDenied,
        data: denial,
        resolve: { title: TitleResolver, returnTab: () => accountActionOrigin(config.tabs) },
      },
    ],
  };
}
