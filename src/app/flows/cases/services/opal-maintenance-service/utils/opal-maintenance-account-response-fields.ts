export function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function positiveId(value: unknown): boolean {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0;
}

export function text(value: unknown): boolean {
  return typeof value === 'string' && value.trim() !== '';
}

export function optionalText(value: unknown): boolean {
  return value == null || typeof value === 'string';
}

export function name(value: unknown, kind: unknown): boolean {
  if (!record(value)) return false;
  if (kind === 'organisation') return text(value['organisationName']);
  return (
    kind === 'individual' && optionalText(value['title']) && optionalText(value['forenames']) && text(value['surname'])
  );
}

export function address(value: unknown): boolean {
  if (value == null) return true;
  if (!record(value)) return false;
  const lines = value['lines'];
  return (
    (lines == null || (Array.isArray(lines) && lines.every((line: unknown) => typeof line === 'string'))) &&
    optionalText(value['postcode']) &&
    optionalText(value['country'])
  );
}
