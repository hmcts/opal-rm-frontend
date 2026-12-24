import { casesAccountMajorCreditorRoutes } from './cases-account-major-creditor.routes';
import type { Routes } from '@angular/router';
import { casesAccountApplicantRoutes } from './cases-account-applicant.routes';
import { casesAccountMinorCreditorRoutes } from './cases-account-minor-creditor.routes';
import { casesAccountRespondentRoutes } from './cases-account-respondent.routes';
import { CASES_ACCOUNT_DETAILS_ROOT } from './constants/cases-account-routing-paths.constant';

export const casesAccountDetailsRoutes: Routes = [
  {
    path: CASES_ACCOUNT_DETAILS_ROOT,
    loadComponent: () => import('../cases-account.component').then((module) => module.CasesAccountComponent),
    data: { sectionKey: 'cases' },
    children: [
      ...casesAccountRespondentRoutes,
      ...casesAccountApplicantRoutes,
      ...casesAccountMinorCreditorRoutes,
      ...casesAccountMajorCreditorRoutes,
    ],
  },
];
