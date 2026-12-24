import { AUTHORITY_TAB } from '../../routing/constants/respondent-account-tabs.constant';

export const CASES_ACCOUNT_RESPONDENT_DETAILS_TABS = [
  { key: 'at-a-glance', label: 'At a glance' },
  { key: 'respondent', label: 'Respondent' },
  { key: AUTHORITY_TAB, label: 'Authority' },
] as const;
