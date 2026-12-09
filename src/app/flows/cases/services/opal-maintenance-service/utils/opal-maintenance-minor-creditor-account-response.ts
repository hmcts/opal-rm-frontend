import type {
  MinorCreditorAccountAtAGlance,
  MinorCreditorAccountHeaderSummary,
} from '../interfaces/opal-maintenance-minor-creditor-account.interface';
import { isCreditorAccountName, isOptionalCreditorAccountAddress } from './opal-maintenance-account-response-fields';
import { isNonBlankString, isOptionalString, isPositiveId, isRecord } from './opal-maintenance-response-guards';

export function isMinorCreditorAccountHeader(value: unknown, id: number): value is MinorCreditorAccountHeaderSummary {
  return (
    isRecord(value) &&
    value['creditorAccountId'] === id &&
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
