import type {
  MajorCreditorAccountAtAGlance,
  MajorCreditorAccountHeaderSummary,
} from '../interfaces/opal-maintenance-major-creditor-account.interface';

export const MAJOR_CREDITOR_ACCOUNT_HEADER_MOCK: MajorCreditorAccountHeaderSummary = {
  creditorAccountId: 11753,
  majorCreditorId: 907,
  businessUnitId: 44,
  accountNumber: 'MJ0011753',
  organisationName: 'Example Support Agency',
  awaitingPayout: 360,
};
export const MAJOR_CREDITOR_ACCOUNT_AT_A_GLANCE_MOCK: MajorCreditorAccountAtAGlance = {
  creditorAccountId: 11753,
  organisationName: 'Example Support Agency',
  address: {
    lines: ['Example House', 'Floor 2', 'Unit 3', '4 Example Road', 'Example Town'],
    postcode: '00-001',
    country: 'Poland',
  },
  paymentMethod: 'BACS payments',
};
