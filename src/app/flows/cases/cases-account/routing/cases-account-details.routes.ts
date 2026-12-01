import type { Routes } from '@angular/router';
import { PRIMARY_NAV_HIDDEN_ROUTE_DATA } from '@app/constants/route-data.constant';
import { casesAccountApplicantRoutes } from '../cases-account-applicant-details/routing/cases-account-applicant.routes';
import { casesAccountRespondentRoutes } from '../cases-account-respondent-details/routing/cases-account-respondent.routes';
import { CASES_ACCOUNT_DETAILS_ROOT } from './cases-account-details-root.constant';

export const casesAccountDetailsRoutes: Routes = [
  {
    path: CASES_ACCOUNT_DETAILS_ROOT,
    data: { ...PRIMARY_NAV_HIDDEN_ROUTE_DATA, sectionKey: 'cases' },
    children: [...casesAccountRespondentRoutes, ...casesAccountApplicantRoutes],
  },
];
