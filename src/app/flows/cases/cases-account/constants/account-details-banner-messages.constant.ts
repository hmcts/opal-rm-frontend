export const ACCOUNT_DETAILS_BANNER_MESSAGES = {
  latest: 'Information is up to date',
  outdated: 'Some information on this page may be out of date.',
  respondentUpdated: 'Respondent details updated.',
  authorityUpdated: 'Central authority details updated.',
  minorCreditorUpdated: 'Minor creditor details updated.',
  minorCreditorTypeRejected: (original: 'Individual' | 'Organisation') =>
    `We could not save your changes. Select ${original} to keep the original minor creditor type and save again.`,
  applicantUpdated: 'Applicant details updated.',
} as const;
