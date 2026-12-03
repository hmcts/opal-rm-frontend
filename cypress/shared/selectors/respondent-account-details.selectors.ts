import type { RespondentAccountTab } from 'src/app/flows/cases/cases-account/cases-account-respondent-details/routing/cases-account-respondent-navigation';
import type { RespondentAccountReadKind } from 'src/app/flows/cases/cases-account/cases-account-respondent-details/stores/respondent-account-details.store';

export const RespondentAccountDetailsSelectors = {
  header: '#respondent-account-header',
  heading: '#respondent-account-heading',
  accountNumber: '#respondent-account-number',
  readStatus: '#respondent-account-read-status',
  error: (read: RespondentAccountReadKind | 'summary') => '#respondent-account-read-error-' + read,
  retry: (read: RespondentAccountReadKind) => '#respondent-account-retry-' + read,
  warning: '#respondent-account-freshness-warning',
  refresh: '#respondent-account-refresh',
  confirmation: '#respondent-account-freshness-confirmation',
  dismissFreshness: '#respondent-account-freshness-confirmation opal-lib-moj-alert-dismiss button',
  tab: (tab: RespondentAccountTab) => '#respondent-account-tab-' + tab,
  panel: (tab: RespondentAccountTab) => '#respondent-account-panel-' + tab,
  respondentPartyDetails: 'app-cases-account-respondent-tab',
  respondentPartyHeading: '#respondent-tab-party-details-heading',
  changeRespondentSection: (section: string) => '#respondent-tab-' + section + '-change',
  respondentRestriction: '#respondent-account-respondent-restriction',
  applicantRestriction: '#respondent-account-applicant-restriction',
  moreActionOptions: '#respondent-account-more-action-options',
  addNote: '#respondent-account-add-note',
  moreActions: '#respondent-account-more-actions button',
  changeCaseType: '#respondent-account-change-case-type',
  changeComment: '#respondent-account-change-comment',
  cancel: '#respondent-account-placeholder-cancel',
  deniedGoBack: '#respondent-account-denied-go-back',
} as const;
