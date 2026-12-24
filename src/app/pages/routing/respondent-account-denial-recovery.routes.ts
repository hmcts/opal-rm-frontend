import { inject } from '@angular/core';
import { Routes } from '@angular/router';
import { routing as commonRouting } from '@hmcts/opal-frontend-common/pages';
import { PAGES_ROUTING_PATHS } from '@hmcts/opal-frontend-common/pages/routing/constants';
import { RespondentAccountDenialRecoveryService } from '../../flows/cases/cases-account/services/respondent-account-denial-recovery.service';

export const respondentAccountDenialRecoveryRoutes: Routes = commonRouting
  .filter(({ path }) => path === PAGES_ROUTING_PATHS.children.permissionDenied)
  .map((route) => ({
    path: route.path,
    canMatch: [() => inject(RespondentAccountDenialRecoveryService).returnUrl() !== null],
    loadComponent: () =>
      import('../../flows/cases/cases-account/cases-account-respondent-details/components/respondent-account-denial-recovery/respondent-account-denial-recovery.component').then(
        (module) => module.RespondentAccountDenialRecoveryComponent,
      ),
    children: [{ ...route, path: '' }],
  }));
