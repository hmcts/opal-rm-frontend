import type { ApplicantAccountDetails } from '../interfaces/opal-maintenance-applicant-details.interface';
import type { ApplicantAccountIdentity } from '../interfaces/opal-maintenance-applicant-identity.interface';
import { matchesApplicantAccountIdentity } from './opal-maintenance-applicant-identity';
import {
  isCreditorAccountName,
  isOptionalCreditorAccountAddress,
  isOptionalAccountAliases,
  isOptionalAccountDate,
} from './opal-maintenance-account-response-fields';
import {
  isRecord,
  isOptionalString,
  isNonBlankString,
  isPositiveId,
  normaliseNumericId,
} from './opal-maintenance-response-guards';

function optionalBank(value: unknown): boolean {
  if (value == null) return true;
  return (
    isRecord(value) &&
    typeof value['type'] === 'string' &&
    ['UK bank account', 'Non-UK bank account', 'None or not applicable'].includes(value['type']) &&
    ['nameOnAccount', 'sortCode', 'accountNumber', 'paymentReference', 'bic', 'iban', 'bankName', 'branchCode'].every(
      (key) => isOptionalString(value[key]),
    )
  );
}

function optionalThirdParty(value: unknown): boolean {
  if (value == null) return true;
  return (
    isRecord(value) &&
    isNonBlankString(value['name']) &&
    isOptionalString(value['relationship']) &&
    isOptionalString(value['reference']) &&
    isOptionalCreditorAccountAddress(value['address'])
  );
}

function normaliseApplicantAddress(value: unknown): unknown {
  if (!isRecord(value) || !('countryId' in value)) return value;
  const countryId = normaliseNumericId(value['countryId']);
  if (countryId != null && !isPositiveId(countryId)) throw new Error('Invalid Applicant country identifier');
  return { ...value, countryId };
}

/** Validates the account and shape; Refresh candidates await association matching with their new Header. */
export function decodeApplicantAccountDetails(
  value: unknown,
  accountId: number,
  expected: ApplicantAccountIdentity | null,
): ApplicantAccountDetails {
  if (!isRecord(value)) throw new Error('Invalid Applicant details response');
  const body = {
    ...value,
    address: normaliseApplicantAddress(value['address']),
    thirdParty: isRecord(value['thirdParty'])
      ? { ...value['thirdParty'], address: normaliseApplicantAddress(value['thirdParty']['address']) }
      : value['thirdParty'],
    applicantAccountId: normaliseNumericId(value['applicantAccountId']),
    respondentAccountId: normaliseNumericId(value['respondentAccountId']),
    applicantAccountPartyId: normaliseNumericId(value['applicantAccountPartyId']),
    partyId: normaliseNumericId(value['partyId']),
  };
  if (!validDetails(body, accountId, expected)) throw new Error('Invalid Applicant details response');
  return body;
}

function validDetails(
  value: Record<string, unknown>,
  id: number,
  expected: ApplicantAccountIdentity | null,
): value is Record<string, unknown> & ApplicantAccountDetails {
  if (
    value['applicantAccountId'] !== id ||
    !isPositiveId(value['respondentAccountId']) ||
    !isPositiveId(value['applicantAccountPartyId']) ||
    !isPositiveId(value['partyId'])
  )
    return false;
  const identity = {
    applicantAccountId: id,
    respondentAccountId: value['respondentAccountId'],
    applicantAccountPartyId: value['applicantAccountPartyId'],
    partyId: value['partyId'],
  };
  return (
    (expected === null || matchesApplicantAccountIdentity(identity, expected)) &&
    isCreditorAccountName(value['name'], value['kind']) &&
    isOptionalCreditorAccountAddress(value['address']) &&
    isOptionalAccountDate(value['dateOfBirth']) &&
    (value['age'] == null || value['age'] === 0 || isPositiveId(value['age'])) &&
    isOptionalAccountAliases(value['aliases']) &&
    [
      'foreignAuthorityReference',
      'mainEmail',
      'otherEmail',
      'mainTelephone',
      'otherTelephone',
      'restrictionReason',
    ].every((key) => isOptionalString(value[key])) &&
    (value['restricted'] == null || typeof value['restricted'] === 'boolean') &&
    optionalThirdParty(value['thirdParty']) &&
    optionalBank(value['bank'])
  );
}
