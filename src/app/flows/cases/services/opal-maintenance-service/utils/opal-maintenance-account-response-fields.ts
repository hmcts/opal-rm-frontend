import { isNonBlankString, isOptionalString, isRecord } from './opal-maintenance-response-guards';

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
