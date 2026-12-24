import type {
  ApplicantAccountAtAGlance,
  ApplicantAccountHeaderSummary,
} from '../interfaces/opal-maintenance-applicant-account.interface';

const name = { title: 'Ms', forenames: 'Synthetic', surname: 'Example' };

export const APPLICANT_ACCOUNT_HEADER_MOCK: ApplicantAccountHeaderSummary = {
  applicantAccountId: 11749,
  applicantAccountPartyId: 21749,
  respondentAccountId: 11748,
  partyId: 31749,
  businessUnitId: 44,
  accountNumber: 'RA0011749',
  kind: 'individual',
  name,
  isCreditor: true,
  awaitingPayout: 0,
};

export const APPLICANT_ACCOUNT_AT_A_GLANCE_MOCK: ApplicantAccountAtAGlance = {
  applicantAccountId: 11749,
  respondentAccountId: 11748,
  applicant: {
    kind: 'individual',
    name,
    dateOfBirth: '2000-02-29',
    age: 24,
    restricted: true,
    address: { lines: ['1 Example Road', 'Example Town'], postcode: 'AB1 2CD', country: 'United Kingdom' },
  },
  respondent: { accountNumber: 'RM0011748', name: { forenames: 'Synthetic', surname: 'Respondent' } },
};
