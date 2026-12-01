import type { Routes } from '@angular/router';
import { PRIMARY_NAV_HIDDEN_ROUTE_DATA } from '@app/constants/route-data.constant';
import { casesAccountApplicantRoutes } from '../applicant/routing/cases-account-applicant.routes';
import { casesAccountRespondentRoutes } from '../respondent/routing/cases-account-respondent.routes';
import { CASES_ACCOUNT_DETAILS_ROOT } from './cases-account-details-root.constant';

export const casesAccountDetailsRoutes: Routes = [
  {
    path: CASES_ACCOUNT_DETAILS_ROOT,
    data: { ...PRIMARY_NAV_HIDDEN_ROUTE_DATA, sectionKey: 'cases' },
    children: [...casesAccountRespondentRoutes, ...casesAccountApplicantRoutes],
  },
];
