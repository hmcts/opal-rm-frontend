import type {
  MinorCreditorAccountAtAGlance,
  MinorCreditorAccountHeaderSummary,
} from '../interfaces/opal-maintenance-minor-creditor-account.interface';
import { address, name, optionalText, positiveId, record, text } from './opal-maintenance-account-response-fields';

export function isMinorCreditorAccountHeader(value: unknown, id: number): value is MinorCreditorAccountHeaderSummary {
  return (
    record(value) &&
    value['creditorAccountId'] === id &&
    positiveId(value['businessUnitId']) &&
    text(value['accountNumber']) &&
    name(value['name'], value['kind']) &&
    typeof value['awaitingPayout'] === 'number' &&
    Number.isFinite(value['awaitingPayout'])
  );
}

function validLinkedRespondent(value: unknown): boolean {
  return (
    value == null ||
    (record(value) &&
      positiveId(value['respondentAccountId']) &&
      text(value['accountNumber']) &&
      name(value['name'], value['kind']))
  );
}

export function isMinorCreditorAccountAtAGlance(value: unknown, id: number): value is MinorCreditorAccountAtAGlance {
  if (!record(value) || value['creditorAccountId'] !== id) return false;
  const creditor = value['creditor'];
  return (
    record(creditor) &&
    name(creditor['name'], creditor['kind']) &&
    address(creditor['address']) &&
    validLinkedRespondent(value['respondent']) &&
    optionalText(value['paymentMethod'])
  );
}
