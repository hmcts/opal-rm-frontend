import type { ApplicantAccountIdentity } from './opal-maintenance-applicant-identity.interface';
import type { ApplicantAccountName } from './opal-maintenance-applicant-account.interface';
import type { AccountDetailsAddress } from '../../../cases-account/interfaces/account-details-address.interface';

/** Synthetic DTO field names follow RM read conventions and await live provider verification. */
export interface ApplicantAccountDetails extends ApplicantAccountIdentity {
  partyId: number;
  kind: 'individual' | 'organisation';
  name: ApplicantAccountName;
  foreignAuthorityReference?: string | null;
  dateOfBirth?: string | null;
  age?: number | null;
  aliases?: { aliasId: number; sequence: number; forenames?: string | null; surname: string }[] | null;
  mainEmail?: string | null;
  otherEmail?: string | null;
  mainTelephone?: string | null;
  otherTelephone?: string | null;
  address?: AccountDetailsAddress | null;
  thirdParty?: {
    name: string;
    relationship?: string | null;
    reference?: string | null;
    address?: AccountDetailsAddress | null;
  } | null;
  restricted?: boolean | null;
  restrictionReason?: string | null;
  bank?: {
    type: 'UK bank account' | 'Non-UK bank account' | 'None or not applicable';
    nameOnAccount?: string | null;
    sortCode?: string | null;
    accountNumber?: string | null;
    paymentReference?: string | null;
    bic?: string | null;
    iban?: string | null;
    bankName?: string | null;
    branchCode?: string | null;
  } | null;
}
