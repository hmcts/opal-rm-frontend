import type { MinorCreditorAccountDetails } from '../interfaces/opal-maintenance-minor-creditor-details.interface';

export const MINOR_CREDITOR_ACCOUNT_BANK_STATES_MOCK: Record<
  'nonUk' | 'none' | 'withheldUk' | 'withheldNonUk',
  MinorCreditorAccountDetails['bank']
> = {
  nonUk: {
    type: 'Non-UK bank account',
    details: {
      nameOnAccount: 'Synthetic overseas payee',
      bic: 'SYNTHETIC-BIC',
      iban: 'SYNTHETIC-IBAN',
      paymentReference: 'Synthetic overseas payment',
      bankName: 'Synthetic fallback bank',
      branchCode: '001',
      accountNumber: '00005678',
    },
  },
  none: { type: 'None or not applicable' },
  withheldUk: { type: 'UK bank account' },
  withheldNonUk: { type: 'Non-UK bank account', details: null },
};
