export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isPositiveId(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0;
}

export function isNonBlankString(value: unknown): value is string {
  return typeof value === 'string' && value.trim() !== '';
}

export function isUsableResultOption(value: unknown): boolean {
  return isRecord(value) && isNonBlankString(value['result_id']) && isNonBlankString(value['result_title']);
}

export function isOptionalString(value: unknown): boolean {
  return value == null || typeof value === 'string';
}

/** Converts decimal-string wire IDs before validation checks positive, safe integer values. */
export function normaliseNumericId(value: unknown): unknown {
  return typeof value === 'string' && /^[1-9]\d*$/.test(value) ? Number(value) : value;
}
