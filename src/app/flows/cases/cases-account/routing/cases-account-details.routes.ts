import { authenticatedRouteGuard } from '@app/guards/authenticated-route.guard';
import { casesAccountMajorCreditorRoutes } from '../cases-account-major-creditor-details/routing/cases-account-major-creditor.routes';
import type { Routes } from '@angular/router';
import { casesAccountApplicantRoutes } from '../cases-account-applicant-details/routing/cases-account-applicant.routes';
import { casesAccountMinorCreditorRoutes } from '../cases-account-minor-creditor-details/routing/cases-account-minor-creditor.routes';
import { casesAccountRespondentRoutes } from '../cases-account-respondent-details/routing/cases-account-respondent.routes';
import { CASES_ACCOUNT_DETAILS_ROOT } from './cases-account-details-root.constant';

export const casesAccountDetailsRoutes: Routes = [
  {
    path: CASES_ACCOUNT_DETAILS_ROOT,
    canActivateChild: [authenticatedRouteGuard()],
    data: { sectionKey: 'cases' },
    children: [
      ...casesAccountRespondentRoutes,
      ...casesAccountApplicantRoutes,
      ...casesAccountMinorCreditorRoutes,
      ...casesAccountMajorCreditorRoutes,
    ],
  },
];
