import { routing as pagesRouting } from '@routing/pages/pages.routes';
import { routing as commonRouting } from '@hmcts/opal-frontend-common/pages';
import { Routes } from '@angular/router';
import { respondentAccountDenialRecoveryRoutes } from './flows/cases/cases-account/cases-account-respondent-details/routing/respondent-account-denial-recovery.routes';

export const routes: Routes = [...respondentAccountDenialRecoveryRoutes, ...commonRouting, ...pagesRouting];
