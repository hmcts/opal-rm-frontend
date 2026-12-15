import type {
  MinorCreditorAccountAtAGlance,
  MinorCreditorAccountHeaderSummary,
} from '../interfaces/opal-maintenance-minor-creditor-account.interface';

const name = { title: 'Ms', forenames: 'Synthetic', surname: 'Example' };

export const MINOR_CREDITOR_ACCOUNT_HEADER_MOCK: MinorCreditorAccountHeaderSummary = {
  creditorAccountId: 11751,
  partyId: 117510,
  businessUnitId: 44,
  accountNumber: 'MC0011751',
  kind: 'individual',
  name,
  awaitingPayout: 360,
};

export const MINOR_CREDITOR_ACCOUNT_AT_A_GLANCE_MOCK: MinorCreditorAccountAtAGlance = {
  creditorAccountId: 11751,
  creditor: {
    kind: 'individual',
    name,
    address: { lines: ['1 Example Road', 'Example Town'], postcode: '00-001', country: 'Poland' },
  },
  respondent: {
    respondentAccountId: 11999,
    accountNumber: 'RM0011999',
    kind: 'individual',
    name: { forenames: 'Synthetic', surname: 'Respondent' },
  },
  paymentMethod: 'BACS payments',
};
