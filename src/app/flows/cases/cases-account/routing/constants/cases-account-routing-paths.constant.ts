export const CASES_ACCOUNT_DETAILS_ROOT = 'cases/account';
export const ACCOUNT_ROLE_PATHS = {
  applicant: 'applicant',
  respondent: 'respondent',
  majorCreditor: 'major-creditor',
  minorCreditor: 'minor-creditor',
} as const;
export const RESPONDENT_ACCOUNT_ROUTE = `/${CASES_ACCOUNT_DETAILS_ROOT}/${ACCOUNT_ROLE_PATHS.respondent}`;
export const RESPONDENT_ACCOUNT_ID_PARAM = 'respondentAccountId';
export const CASE_TYPE_SEGMENT = 'case-type';
export const COMMENT_SEGMENT = 'comment';
export const APPLICANT_ACCOUNT_ROUTE = `/${CASES_ACCOUNT_DETAILS_ROOT}/${ACCOUNT_ROLE_PATHS.applicant}`;
export const APPLICANT_ACCOUNT_TAB = 'applicant';
export const APPLICANT_ACCOUNT_ID_PARAM = 'applicantAccountId';
export const MINOR_CREDITOR_ACCOUNT_ROUTE = `/${CASES_ACCOUNT_DETAILS_ROOT}/${ACCOUNT_ROLE_PATHS.minorCreditor}`;
export const CREDITOR_ACCOUNT_ID_PARAM = 'creditorAccountId';
export const MINOR_CREDITOR_ACCOUNT_TAB = 'creditor';
export const ACCOUNT_NOTE_PATH = 'note/add';
export const ACCOUNT_NOTE_DENIED_PATH = ACCOUNT_NOTE_PATH + '/permission-denied';

export const ACCOUNT_PAGE_PATHS = {
  details: 'details',
  permissionDenied: 'permission-denied',
  respondentChange: 'respondent/change',
  authorityChange: 'authority/change',
  caseTypeChange: CASE_TYPE_SEGMENT + '/change',
  commentChange: COMMENT_SEGMENT + '/change',
  applicantChange: 'applicant/change',
  creditorChange: 'creditor/change',
} as const;
