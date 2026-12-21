export const ApplicantAccountDetailsSelectors = {
  addNote: '#applicant-account-add-note',
  field: (suffix: string, kind: 'individual' | 'organisation' = 'individual') =>
    `#create_casefile_applicant_${kind}_${suffix}`,
  countryAutocomplete: '#create_casefile_applicant_individual_country_id-autocomplete',
  save: '#returnToCaseDetails',
  cancel: '#cancelApplicantDetails a',
  error: '#applicant-change-error',
  saved: '#applicant-saved-freshness-confirmation',
  savedReturn: '#account-editor-return',
} as const;
