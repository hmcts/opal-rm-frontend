import type {
  MinorCreditorAccountAtAGlance,
  MinorCreditorAccountHeaderSummary,
} from '../interfaces/opal-maintenance-minor-creditor-account.interface';
import { isCreditorAccountName, isOptionalCreditorAccountAddress } from './opal-maintenance-account-response-fields';
import {
  isNonBlankString,
  isOptionalString,
  isPositiveId,
  isRecord,
  normaliseNumericId,
} from './opal-maintenance-response-guards';

export function isMinorCreditorAccountHeader(value: unknown, id: number): value is MinorCreditorAccountHeaderSummary {
  return (
    isRecord(value) &&
    value['creditorAccountId'] === id &&
    (value['partyId'] == null || isPositiveId(value['partyId'])) &&
    isPositiveId(value['businessUnitId']) &&
    isNonBlankString(value['accountNumber']) &&
    isCreditorAccountName(value['name'], value['kind']) &&
    typeof value['awaitingPayout'] === 'number' &&
    Number.isFinite(value['awaitingPayout'])
  );
}

function validLinkedRespondent(value: unknown): boolean {
  return (
    value == null ||
    (isRecord(value) &&
      isPositiveId(value['respondentAccountId']) &&
      isNonBlankString(value['accountNumber']) &&
      isCreditorAccountName(value['name'], value['kind']) &&
      (value['restricted'] == null || typeof value['restricted'] === 'boolean'))
  );
}

export function isMinorCreditorAccountAtAGlance(value: unknown, id: number): value is MinorCreditorAccountAtAGlance {
  if (!isRecord(value) || value['creditorAccountId'] !== id) return false;
  const creditor = value['creditor'];
  return (
    isRecord(creditor) &&
    isCreditorAccountName(creditor['name'], creditor['kind']) &&
    isOptionalCreditorAccountAddress(creditor['address']) &&
    validLinkedRespondent(value['respondent']) &&
    isOptionalString(value['paymentMethod'])
  );
}

/** Adds numeric-string support only for the new party field; existing Header ID checks remain unchanged. */
export function decodeMinorCreditorAccountHeader(value: unknown, id: number): MinorCreditorAccountHeaderSummary {
  if (!isRecord(value)) throw new Error('Invalid Minor creditor account response');
  const body = value['partyId'] == null ? value : { ...value, partyId: normaliseNumericId(value['partyId']) };
  if (!isMinorCreditorAccountHeader(body, id)) throw new Error('Invalid Minor creditor account response');
  return body;
}
