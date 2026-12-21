import { routing as pagesRouting } from '@routing/pages/pages.routes';
import { routing as commonRouting } from '@hmcts/opal-frontend-common/pages';
import type { Route, Routes } from '@angular/router';
import { accountGuard } from '@hmcts/opal-frontend-common/guards/account';
import { authGuard } from '@hmcts/opal-frontend-common/guards/auth';
import { respondentAccountDenialRecoveryRoutes } from './flows/cases/cases-account/cases-account-respondent-details/routing/respondent-account-denial-recovery.routes';

// Guards on the same route run concurrently. Recheck both levels even when Angular reuses the page.
export function protectedPages(pages: Routes): Route {
  return {
    path: '',
    canActivate: [authGuard],
    runGuardsAndResolvers: 'always',
    children: [
      {
        path: '',
        canActivate: [accountGuard],
        runGuardsAndResolvers: 'always',
        children: pages,
      },
    ],
  };
}

export const routes: Routes = [
  ...respondentAccountDenialRecoveryRoutes,
  ...commonRouting,
  protectedPages(pagesRouting),
];
