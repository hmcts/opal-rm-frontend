import { OPAL_MAINTENANCE_CASE_TYPES } from '../constants/opal-maintenance-case-types.constant';
import {
  isOptionalAccountAliases as isOptionalAliases,
  isOptionalAccountDate as isOptionalDate,
} from './opal-maintenance-account-response-fields';
import type {
  RespondentAccountAtAGlance,
  RespondentAccountHeaderSummary,
  RespondentAccountParty,
} from '../interfaces/opal-maintenance-respondent-account.interface';

import { normaliseNumericId } from './opal-maintenance-response-guards';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isPositiveId(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0;
}

function isOptionalString(value: unknown): boolean {
  return value === undefined || value === null || typeof value === 'string';
}

function isOptionalBoolean(value: unknown): boolean {
  return value === undefined || value === null || typeof value === 'boolean';
}

function isNonBlankString(value: unknown): boolean {
  return typeof value === 'string' && value.trim().length > 0;
}

function isName(value: unknown): boolean {
  return (
    isRecord(value) &&
    isNonBlankString(value['surname']) &&
    isOptionalString(value['title']) &&
    isOptionalString(value['forenames'])
  );
}

function isAccountResponse(value: unknown, accountId: number): value is Record<string, unknown> {
  return (
    isRecord(value) &&
    value['respondentAccountId'] === accountId &&
    isNonBlankString(value['version']) &&
    value['enforcementStatus'] === null
  );
}

function isAccountStatus(value: unknown): boolean {
  return (
    isRecord(value) &&
    ((value['code'] === 'L' && value['display'] === 'Live') ||
      (value['code'] === 'C' && value['display'] === 'Completed'))
  );
}

function isOptionalAddress(value: unknown): boolean {
  if (value === undefined || value === null) return true;
  return (
    isRecord(value) &&
    Array.isArray(value['lines']) &&
    value['lines'].length <= 5 &&
    value['lines'].every((line: unknown) => typeof line === 'string') &&
    isOptionalString(value['postcode']) &&
    isOptionalString(value['country'])
  );
}

function isOptionalAge(value: Record<string, unknown>): boolean {
  const age = value['age'];
  return (
    age === undefined ||
    (typeof value['dateOfBirth'] === 'string' && typeof age === 'number' && Number.isSafeInteger(age) && age >= 0)
  );
}

function isRespondentSummary(value: unknown): boolean {
  return (
    isRecord(value) &&
    isName(value['name']) &&
    isOptionalDate(value['dateOfBirth']) &&
    isOptionalAge(value) &&
    isOptionalAddress(value['address']) &&
    isOptionalString(value['mainEmail']) &&
    isOptionalBoolean(value['restricted'])
  );
}

function isOptionalApplicant(value: unknown): boolean {
  if (value === undefined || value === null) return true;
  if (!isRecord(value) || !isPositiveId(value['accountId']) || !isOptionalString(value['accountNumber'])) return false;
  if (value['kind'] === 'individual') return isName(value['name']) && isOptionalBoolean(value['restricted']);
  return value['kind'] === 'organisation' && isNonBlankString(value['organisationName']);
}

const caseTypes = new Set<unknown>([...Object.values(OPAL_MAINTENANCE_CASE_TYPES), null]);

export function isRespondentAccountHeaderSummary(
  value: unknown,
  accountId: number,
): value is RespondentAccountHeaderSummary {
  return (
    isAccountResponse(value, accountId) &&
    isPositiveId(value['respondentAccountPartyId']) &&
    isPositiveId(value['partyId']) &&
    isPositiveId(value['businessUnitId']) &&
    isNonBlankString(value['accountNumber']) &&
    value['accountType'] === 'Respondent' &&
    isName(value['name']) &&
    caseTypes.has(value['caseType']) &&
    Number.isFinite(value['arrears']) &&
    Number.isFinite(value['balance']) &&
    isOptionalDate(value['arrearsUpdatedDate']) &&
    isAccountStatus(value['accountStatus']) &&
    value['hasOutstandingCaseHearing'] === false
  );
}

export function isRespondentAccountAtAGlance(value: unknown, accountId: number): value is RespondentAccountAtAGlance {
  return (
    isAccountResponse(value, accountId) &&
    isRespondentSummary(value['respondent']) &&
    isOptionalApplicant(value['applicant']) &&
    isOptionalString(value['comment']) &&
    isOptionalString(value['authorityReference'])
  );
}

function isOptionalPartyAddress(value: unknown): boolean {
  return (
    isOptionalAddress(value) &&
    (!isRecord(value) || value['countryId'] === undefined || isPositiveId(value['countryId']))
  );
}

function isOptionalPartyGroup(value: unknown, optionalFields: readonly string[]): boolean {
  return (
    value == null ||
    (isRecord(value) &&
      isNonBlankString(value['name']) &&
      optionalFields.every((field) => isOptionalString(value[field])) &&
      isOptionalPartyAddress(value['address']))
  );
}

function normalisePartyAddress(value: unknown): unknown {
  if (!isRecord(value)) return value;
  const address = value['address'];
  if (!isRecord(address) || address['countryId'] === undefined) return value;
  return { ...value, address: { ...address, countryId: normaliseNumericId(address['countryId']) } };
}

/** Retains the numeric model while accepting decimal-string identifiers from the party endpoint. */
export function normaliseRespondentPartyIds(value: unknown): unknown {
  if (!isRecord(value)) return value;
  return {
    ...(normalisePartyAddress(value) as Record<string, unknown>),
    thirdParty: normalisePartyAddress(value['thirdParty']),
    employment: normalisePartyAddress(value['employment']),
    respondentAccountId: normaliseNumericId(value['respondentAccountId']),
    respondentAccountPartyId: normaliseNumericId(value['respondentAccountPartyId']),
    partyId: normaliseNumericId(value['partyId']),
  };
}

export function isRespondentAccountParty(
  value: unknown,
  accountId: number,
  relationshipId: number,
): value is RespondentAccountParty {
  return (
    isRecord(value) &&
    value['respondentAccountId'] === accountId &&
    value['respondentAccountPartyId'] === relationshipId &&
    isPositiveId(value['partyId']) &&
    isNonBlankString(value['version']) &&
    isRecord(value['name']) &&
    isName(value['name']) &&
    isNonBlankString(value['name']['forenames']) &&
    isOptionalDate(value['dateOfBirth']) &&
    isOptionalAge(value) &&
    [
      'nationalInsuranceNumber',
      'otherPersonalInformation',
      'mainEmail',
      'otherEmail',
      'mainTelephone',
      'otherTelephone',
      'restrictionReason',
    ].every((field) => isOptionalString(value[field])) &&
    isOptionalAliases(value['aliases']) &&
    isOptionalPartyAddress(value['address']) &&
    isOptionalPartyGroup(value['thirdParty'], ['relationship', 'reference']) &&
    isOptionalPartyGroup(value['employment'], ['reference', 'email', 'telephone']) &&
    typeof value['restricted'] === 'boolean'
  );
}
