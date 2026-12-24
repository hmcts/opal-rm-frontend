import type { RespondentAccountParty } from '../interfaces/opal-maintenance-respondent-account.interface';
import { RESPONDENT_ACCOUNT_PARTY_MOCK } from './opal-maintenance-respondent-party.mock';

const address = { lines: ['1 Example Road', 'Synthetic Town'], postcode: '00-001', country: 'Poland', countryId: 1 };

export const RESPONDENT_EDIT_PARTY_MOCK: RespondentAccountParty = {
  ...RESPONDENT_ACCOUNT_PARTY_MOCK,
  address,
  thirdParty: { name: 'Example contact', relationship: 'Representative', reference: 'CONTACT-1', address },
  employment: {
    name: 'Example employer',
    reference: 'EMPLOYER-1',
    email: 'employer@example.test',
    telephone: '07700900125',
    address,
  },
};
