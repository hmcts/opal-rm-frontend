import type { ApplicantAccountDetails } from '../interfaces/opal-maintenance-applicant-details.interface';
import { APPLICANT_ACCOUNT_DETAILS_MOCK } from './opal-maintenance-applicant-details.mock';
export const APPLICANT_EDIT_DETAILS_MOCK: ApplicantAccountDetails = {
  ...APPLICANT_ACCOUNT_DETAILS_MOCK,
  address: { ...APPLICANT_ACCOUNT_DETAILS_MOCK.address, countryId: 826 },
  thirdParty: {
    name: 'Synthetic representative',
    relationship: 'Solicitor',
    reference: 'SYNTHETIC-1',
    address: { lines: ['2 Example Road'], postcode: 'AB1 2CD', country: 'United Kingdom', countryId: 826 },
  },
  bank: { ...APPLICANT_ACCOUNT_DETAILS_MOCK.bank!, paymentReference: 'Synthetic pay' },
};

export const APPLICANT_EDIT_ORGANISATION_MOCK: ApplicantAccountDetails = {
  ...APPLICANT_EDIT_DETAILS_MOCK,
  kind: 'organisation',
  name: { organisationName: 'SYNTHETIC ORG' },
  foreignAuthorityReference: 'SYNTHETIC01',
};
