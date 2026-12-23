import type {
  MajorCreditorAccountAtAGlance,
  MajorCreditorAccountHeaderSummary,
} from '../interfaces/opal-maintenance-major-creditor-account.interface';
import { isNonBlankString, isPositiveId, isRecord, isOptionalString } from './opal-maintenance-response-guards';
import { isOptionalCreditorAccountAddress } from './opal-maintenance-account-response-fields';

function isMajorCreditor(value: unknown, id: number): value is Record<string, unknown> {
  return isRecord(value) && value['creditorAccountId'] === id && isNonBlankString(value['organisationName']);
}

export function isMajorCreditorAccountHeader(value: unknown, id: number): value is MajorCreditorAccountHeaderSummary {
  return (
    isMajorCreditor(value, id) &&
    isPositiveId(value['majorCreditorId']) &&
    isPositiveId(value['businessUnitId']) &&
    isNonBlankString(value['accountNumber']) &&
    typeof value['awaitingPayout'] === 'number' &&
    Number.isFinite(value['awaitingPayout'])
  );
}

export function isMajorCreditorAccountAtAGlance(value: unknown, id: number): value is MajorCreditorAccountAtAGlance {
  return (
    isMajorCreditor(value, id) &&
    isOptionalCreditorAccountAddress(value['address']) &&
    isOptionalString(value['paymentMethod'])
  );
}
