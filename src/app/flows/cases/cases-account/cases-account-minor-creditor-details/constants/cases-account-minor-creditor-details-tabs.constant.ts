import { MINOR_CREDITOR_ACCOUNT_TAB } from '../../routing/constants/cases-account-routing-paths.constant';

export const CASES_ACCOUNT_MINOR_CREDITOR_DETAILS_TABS = [
  { label: 'At a glance', fragment: undefined },
  { label: 'Creditor', fragment: MINOR_CREDITOR_ACCOUNT_TAB },
] as const;
