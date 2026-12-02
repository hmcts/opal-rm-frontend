import { DateTime } from 'luxon';
import type {
  ApplicantAccountAtAGlance,
  ApplicantAccountHeaderSummary,
} from '../interfaces/opal-maintenance-applicant-account.interface';

import { address, name, positiveId, record, text } from './opal-maintenance-account-response-fields';

/** The provider also serialises account IDs as decimal strings. Validate the resulting numbers below. */
export function normaliseApplicantAccountIds(value: unknown): unknown {
  if (!record(value)) return value;
  const numericId = (id: unknown) => (typeof id === 'string' && /^[1-9]\d*$/.test(id) ? Number(id) : id);
  return {
    ...value,
    applicantAccountId: numericId(value['applicantAccountId']),
    respondentAccountId: numericId(value['respondentAccountId']),
  };
}

function account(value: unknown, id: number): value is Record<string, unknown> {
  return record(value) && value['applicantAccountId'] === id && positiveId(value['respondentAccountId']);
}

export function isApplicantAccountHeader(value: unknown, id: number): value is ApplicantAccountHeaderSummary {
  if (!account(value, id)) return false;
  const payout = value['awaitingPayout'];
  return (
    positiveId(value['applicantAccountPartyId']) &&
    positiveId(value['partyId']) &&
    positiveId(value['businessUnitId']) &&
    text(value['accountNumber']) &&
    name(value['name'], value['kind']) &&
    typeof value['isCreditor'] === 'boolean' &&
    (value['isCreditor'] === true ? typeof payout === 'number' && Number.isFinite(payout) : payout == null)
  );
}

export function isApplicantAccountAtAGlance(value: unknown, id: number): value is ApplicantAccountAtAGlance {
  if (!account(value, id)) return false;
  const applicant = value['applicant'];
  const linked = value['respondent'];
  if (!record(applicant) || !record(linked)) return false;
  const age = applicant['age'];
  const dob = applicant['dateOfBirth'];
  return (
    name(applicant['name'], applicant['kind']) &&
    address(applicant['address']) &&
    (dob == null ||
      (typeof dob === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dob) && DateTime.fromISO(dob, { zone: 'utc' }).isValid)) &&
    (age == null || age === 0 || positiveId(age)) &&
    (applicant['restricted'] == null || typeof applicant['restricted'] === 'boolean') &&
    (linked['restricted'] == null || typeof linked['restricted'] === 'boolean') &&
    text(linked['accountNumber']) &&
    name(linked['name'], 'individual')
  );
}
