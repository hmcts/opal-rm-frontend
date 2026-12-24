import { DateTime } from 'luxon';
import { isNonBlankString, isOptionalString, isPositiveId, isRecord } from './opal-maintenance-response-guards';

export function isCreditorAccountName(value: unknown, kind: unknown): boolean {
  if (!isRecord(value)) return false;
  if (kind === 'organisation') return isNonBlankString(value['organisationName']);
  return (
    kind === 'individual' &&
    isOptionalString(value['title']) &&
    isOptionalString(value['forenames']) &&
    isNonBlankString(value['surname'])
  );
}

export function isOptionalCreditorAccountAddress(value: unknown): boolean {
  if (value == null) return true;
  if (!isRecord(value)) return false;
  const lines = value['lines'];
  return (
    (lines == null || (Array.isArray(lines) && lines.every((line: unknown) => typeof line === 'string'))) &&
    isOptionalString(value['postcode']) &&
    isOptionalString(value['country'])
  );
}

export function isOptionalAccountDate(value: unknown): boolean {
  return (
    value === undefined ||
    value === null ||
    (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && DateTime.fromISO(value, { zone: 'utc' }).isValid)
  );
}

export function isOptionalAccountAliases(value: unknown): boolean {
  if (value == null) return true;
  if (!Array.isArray(value) || value.length > 5) return false;
  const ids = new Set<unknown>();
  const sequences = new Set<unknown>();
  for (const alias of value) {
    if (
      !isRecord(alias) ||
      !isPositiveId(alias['aliasId']) ||
      !isPositiveId(alias['sequence']) ||
      alias['sequence'] > 5 ||
      !isCreditorAccountName(alias, 'individual')
    )
      return false;
    ids.add(alias['aliasId']);
    sequences.add(alias['sequence']);
  }
  return ids.size === value.length && sequences.size === value.length;
}
