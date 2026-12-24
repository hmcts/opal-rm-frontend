import { APPLICANT_ACCOUNT_TAB } from '../../routing/constants/cases-account-routing-paths.constant';

export const CASES_ACCOUNT_APPLICANT_DETAILS_TABS = [
  { label: 'At a glance', fragment: undefined },
  { label: 'Applicant', fragment: APPLICANT_ACCOUNT_TAB },
] as const;
