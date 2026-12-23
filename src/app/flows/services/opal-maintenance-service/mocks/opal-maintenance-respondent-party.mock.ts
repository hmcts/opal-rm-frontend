import type { RespondentAccountParty } from '../interfaces/opal-maintenance-respondent-account.interface';
import { RESPONDENT_ACCOUNT_HEADER_MOCK as header } from './opal-maintenance-respondent-account.mock';

export const RESPONDENT_ACCOUNT_SPARSE_PARTY_MOCK: RespondentAccountParty = {
  respondentAccountId: header.respondentAccountId,
  respondentAccountPartyId: header.respondentAccountPartyId,
  partyId: header.partyId,
  version: header.version,
  name: { forenames: 'Synthetic', surname: 'Example' },
  restricted: false,
};

const address = { lines: ['1 Example Road', 'Synthetic Town'], postcode: '00-001', country: 'Poland' };

export const RESPONDENT_ACCOUNT_PARTY_MOCK: RespondentAccountParty = {
  ...RESPONDENT_ACCOUNT_SPARSE_PARTY_MOCK,
  name: { title: 'Mr', forenames: 'Synthetic', surname: 'Example' },
  dateOfBirth: '1982-06-08',
  age: 43,
  nationalInsuranceNumber: 'QQ123456C',
  otherPersonalInformation: 'Synthetic information',
  aliases: [
    { aliasId: 102, sequence: 2, forenames: 'Second', surname: 'Example' },
    { aliasId: 101, sequence: 1, forenames: 'First', surname: 'Example' },
  ],
  mainEmail: 'respondent@example.test',
  otherEmail: 'other@example.test',
  mainTelephone: '07700900123',
  otherTelephone: '07700900124',
  address,
  thirdParty: { name: 'Example contact', relationship: 'Representative', reference: 'CONTACT-1', address },
  employment: {
    name: 'Example employer',
    reference: 'EMPLOYER-1',
    email: 'employer@example.test',
    telephone: '07700900125',
    address,
  },
  restricted: true,
  restrictionReason: 'Synthetic restriction reason',
};
