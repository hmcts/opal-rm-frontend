import type { MinorCreditorAccountDetails } from '../interfaces/opal-maintenance-minor-creditor-details.interface';
import type { MinorCreditorAccountIdentity } from '../interfaces/opal-maintenance-minor-creditor-identity.interface';
import { isCreditorAccountName, isOptionalCreditorAccountAddress } from './opal-maintenance-account-response-fields';
import { matchesMinorCreditorAccountIdentity } from './opal-maintenance-minor-creditor-identity';
import { isRecord, isOptionalString, isPositiveId, normaliseNumericId } from './opal-maintenance-response-guards';

function validBank(value: unknown): boolean {
  if (
    !isRecord(value) ||
    typeof value['type'] !== 'string' ||
    !['UK bank account', 'Non-UK bank account', 'None or not applicable'].includes(value['type'])
  )
    return false;
  const details = value['details'];
  if (details == null) return true;
  return (
    isRecord(details) &&
    ['nameOnAccount', 'sortCode', 'accountNumber', 'paymentReference', 'bic', 'iban', 'bankName', 'branchCode'].every(
      (field) => isOptionalString(details[field]),
    )
  );
}

/** Validates the account and shape; Refresh candidates await association matching with their new Header. */
export function decodeMinorCreditorAccountDetails(
  value: unknown,
  accountId: number,
  expected: MinorCreditorAccountIdentity | null,
): MinorCreditorAccountDetails {
  if (!isRecord(value)) throw new Error('Invalid Minor creditor details response');
  const body = {
    ...value,
    creditorAccountId: normaliseNumericId(value['creditorAccountId']),
    partyId: normaliseNumericId(value['partyId']),
  };
  if (!validDetails(body, accountId, expected)) throw new Error('Invalid Minor creditor details response');
  return body;
}

function validDetails(
  value: Record<string, unknown>,
  accountId: number,
  expected: MinorCreditorAccountIdentity | null,
): value is Record<string, unknown> & MinorCreditorAccountDetails {
  if (value['creditorAccountId'] !== accountId || !isPositiveId(value['partyId'])) return false;
  return (
    (expected === null ||
      matchesMinorCreditorAccountIdentity({ creditorAccountId: accountId, partyId: value['partyId'] }, expected)) &&
    isCreditorAccountName(value['name'], value['kind']) &&
    isOptionalCreditorAccountAddress(value['address']) &&
    validBank(value['bank'])
  );
}
