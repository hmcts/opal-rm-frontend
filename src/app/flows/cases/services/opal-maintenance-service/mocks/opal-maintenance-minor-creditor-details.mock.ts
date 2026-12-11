import type { MinorCreditorAccountDetails } from '../interfaces/opal-maintenance-minor-creditor-details.interface';
import {
  MINOR_CREDITOR_ACCOUNT_HEADER_MOCK as header,
  MINOR_CREDITOR_ACCOUNT_AT_A_GLANCE_MOCK as summary,
} from './opal-maintenance-minor-creditor-account.mock';

export const MINOR_CREDITOR_ACCOUNT_DETAILS_MOCK: MinorCreditorAccountDetails = {
  creditorAccountId: header.creditorAccountId,
  partyId: 117510,
  kind: 'individual',
  name: { title: 'Ms', forenames: 'Synthetic', surname: 'Example' },
  address: summary.creditor.address,
  bank: {
    type: 'UK bank account',
    details: {
      nameOnAccount: 'Synthetic payee',
      sortCode: '001122',
      accountNumber: '00001234',
      paymentReference: 'Synthetic payment',
    },
  },
};
