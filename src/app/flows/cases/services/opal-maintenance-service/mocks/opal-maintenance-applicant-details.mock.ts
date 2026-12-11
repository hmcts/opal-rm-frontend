import type { ApplicantAccountDetails } from '../interfaces/opal-maintenance-applicant-details.interface';

export const APPLICANT_ACCOUNT_DETAILS_MOCK: ApplicantAccountDetails = {
  applicantAccountId: 11749,
  respondentAccountId: 11748,
  applicantAccountPartyId: 21749,
  partyId: 31749,
  kind: 'individual',
  name: { title: 'Ms', forenames: 'Synthetic', surname: 'Example' },
  dateOfBirth: '1982-06-08',
  age: 43,
  aliases: [{ aliasId: 1, sequence: 1, forenames: 'Synthetic', surname: 'Alias' }],
  mainEmail: 'applicant@example.invalid',
  otherEmail: null,
  mainTelephone: '00000000000',
  address: { lines: ['1 Example Road', 'Example Town'], postcode: 'AB1 2CD', country: 'United Kingdom' },
  thirdParty: { name: 'Synthetic representative', relationship: 'Solicitor', reference: 'SYNTHETIC-1' },
  restricted: true,
  restrictionReason: 'Synthetic restriction reason',
  bank: {
    type: 'UK bank account',
    nameOnAccount: 'Synthetic Example',
    sortCode: '001122',
    accountNumber: '00123456',
    paymentReference: 'Synthetic reference',
  },
};
