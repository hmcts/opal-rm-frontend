import { DateTime } from 'luxon';
import type {
  ApplicantAccountAtAGlance,
  ApplicantAccountHeaderSummary,
} from '../interfaces/opal-maintenance-applicant-account.interface';

import { isCreditorAccountName, isOptionalCreditorAccountAddress } from './opal-maintenance-account-response-fields';
import { isNonBlankString, isPositiveId, isRecord } from './opal-maintenance-response-guards';

/** The provider also serialises account IDs as decimal strings. Validate the resulting numbers below. */
export function normaliseApplicantAccountIds(value: unknown): unknown {
  if (!isRecord(value)) return value;
  const numericId = (id: unknown) => (typeof id === 'string' && /^[1-9]\d*$/.test(id) ? Number(id) : id);
  return {
    ...value,
    applicantAccountId: numericId(value['applicantAccountId']),
    respondentAccountId: numericId(value['respondentAccountId']),
  };
}

function account(value: unknown, id: number): value is Record<string, unknown> {
  return isRecord(value) && value['applicantAccountId'] === id && isPositiveId(value['respondentAccountId']);
}

export function isApplicantAccountHeader(value: unknown, id: number): value is ApplicantAccountHeaderSummary {
  if (!account(value, id)) return false;
  const payout = value['awaitingPayout'];
  return (
    isPositiveId(value['applicantAccountPartyId']) &&
    isPositiveId(value['partyId']) &&
    isPositiveId(value['businessUnitId']) &&
    isNonBlankString(value['accountNumber']) &&
    isCreditorAccountName(value['name'], value['kind']) &&
    typeof value['isCreditor'] === 'boolean' &&
    (value['isCreditor'] === true ? typeof payout === 'number' && Number.isFinite(payout) : payout == null)
  );
}

export function isApplicantAccountAtAGlance(value: unknown, id: number): value is ApplicantAccountAtAGlance {
  if (!account(value, id)) return false;
  const applicant = value['applicant'];
  const linked = value['respondent'];
  if (!isRecord(applicant) || !isRecord(linked)) return false;
  const age = applicant['age'];
  const dob = applicant['dateOfBirth'];
  return (
    isCreditorAccountName(applicant['name'], applicant['kind']) &&
    isOptionalCreditorAccountAddress(applicant['address']) &&
    (dob == null ||
      (typeof dob === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dob) && DateTime.fromISO(dob, { zone: 'utc' }).isValid)) &&
    (age == null || age === 0 || isPositiveId(age)) &&
    (applicant['restricted'] == null || typeof applicant['restricted'] === 'boolean') &&
    (linked['restricted'] == null || typeof linked['restricted'] === 'boolean') &&
    isNonBlankString(linked['accountNumber']) &&
    isCreditorAccountName(linked['name'], 'individual')
  );
}
