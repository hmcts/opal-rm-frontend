import type { RespondentAccountAuthority } from '../interfaces/opal-maintenance-respondent-authority.interface';
import {
  isRecord,
  isPositiveId,
  isNonBlankString,
  isOptionalString,
  normaliseNumericId,
} from './opal-maintenance-response-guards';

export function normaliseRespondentAuthorityIds(value: unknown): unknown {
  if (!isRecord(value) || !isRecord(value['authority'])) return value;
  const authority = value['authority'];
  return {
    ...value,
    respondentAccountId: normaliseNumericId(value['respondentAccountId']),
    authority: {
      ...authority,
      centralAuthorityId:
        authority['centralAuthorityId'] == null ? null : normaliseNumericId(authority['centralAuthorityId']),
    },
  };
}

export function isRespondentAccountAuthority(value: unknown, accountId: number): value is RespondentAccountAuthority {
  if (!isRecord(value) || !isPositiveId(value['respondentAccountId']) || value['respondentAccountId'] !== accountId)
    return false;
  const authority = value['authority'];
  if (
    !isRecord(authority) ||
    !isOptionalString(authority['remoReference']) ||
    !isOptionalString(authority['centralAuthorityReference'])
  )
    return false;
  return authority['centralAuthorityId'] === null
    ? authority['centralAuthorityName'] === undefined
    : isPositiveId(authority['centralAuthorityId']) && isNonBlankString(authority['centralAuthorityName']);
}
