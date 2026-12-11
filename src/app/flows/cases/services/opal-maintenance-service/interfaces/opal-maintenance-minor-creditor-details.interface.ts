import type { AccountDetailsAddress } from '../../../cases-account/interfaces/account-details-address.interface';
import type { AccountDetailsBankFields } from '../../../cases-account/interfaces/account-details-bank-fields.interface';
import type { MinorCreditorParty } from './opal-maintenance-minor-creditor-account.interface';
import type { MinorCreditorAccountIdentity } from './opal-maintenance-minor-creditor-identity.interface';

/** Synthetic read DTO; live provider field names and bank-view policy require integration verification. */
export type MinorCreditorAccountDetails = MinorCreditorParty &
  MinorCreditorAccountIdentity & {
    address?: AccountDetailsAddress | null;
    bank: {
      type: 'UK bank account' | 'Non-UK bank account' | 'None or not applicable';
      details?: AccountDetailsBankFields | null;
    };
  };
