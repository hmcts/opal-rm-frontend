import { AUTHORITY_TAB } from './constants/respondent-account-tabs.constant';
import type { RespondentAccountTab } from './types/respondent-account-tab.type';

export const RESPONDENT_ACTION_CANCEL_INFO = Object.freeze({ restoreAccountFocus: true });

export const RESPONDENT_CHANGE_SECTIONS = {
  party: 'party-details',
  contact: 'contact-details',
  thirdParty: 'third-party-details',
  employment: 'employment-details',
  restrictions: 'restrictions',
} as const;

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
