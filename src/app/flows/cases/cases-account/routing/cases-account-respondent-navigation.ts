import { CASES_ACCOUNT_RESPONDENT_ROUTING_PATHS } from './constants/cases-account-respondent-routing-paths.constant';

export const RESPONDENT_ACCOUNT_ID_PARAM = 'respondentAccountId';
export const CASE_TYPE_SEGMENT = 'case-type';
export const COMMENT_SEGMENT = 'comment';
export const AUTHORITY_TAB = 'authority';
export const RESPONDENT_ACTION_TABS = ['respondent', AUTHORITY_TAB] as const;
export const RESPONDENT_ACCOUNT_ROUTE = `/${CASES_ACCOUNT_RESPONDENT_ROUTING_PATHS.root}`;
export const RESPONDENT_ACCOUNT_DETAILS_FLAG = 'release-1c-rm-account-details';
export const RESPONDENT_ACTION_CANCEL_INFO = Object.freeze({ restoreAccountFocus: true });

export const RESPONDENT_CHANGE_SECTIONS = {
  party: 'party-details',
  contact: 'contact-details',
  thirdParty: 'third-party-details',
  employment: 'employment-details',
  restrictions: 'restrictions',
} as const;

export type RespondentAccountTab = 'at-a-glance' | 'respondent' | typeof AUTHORITY_TAB;

export interface RespondentAccountActionInfo {
  returnTab: RespondentAccountTab;
}

export function respondentAccountTab(value: unknown): RespondentAccountTab {
  return value === AUTHORITY_TAB || value === 'respondent' ? value : 'at-a-glance';
}

export function respondentAccountReturnFragment(tab: RespondentAccountTab): string | undefined {
  return tab === 'at-a-glance' ? undefined : tab;
}

export function respondentAccountRouteId(value: string | null): number | null {
  if (value === null || !/^[1-9]\d*$/.test(value)) return null;
  const id = Number(value);
  return Number.isSafeInteger(id) ? id : null;
}
