import { isRecord } from '../../../../services/opal-maintenance-service/utils/opal-maintenance-response-guards';
/** Walk only writable keys; hidden/withheld fields never become clears. */
export function retainApplicantValues<T>(original: unknown, before: unknown, after: T): T {
  if (Array.isArray(after)) {
    return JSON.stringify(before) === JSON.stringify(after) && Array.isArray(original) ? (original as T) : after;
  }
  if (isRecord(after)) {
    const previous = isRecord(before) ? before : {};
    const source = isRecord(original) ? original : {};
    return Object.fromEntries(
      Object.entries(after).map(([key, value]) => [key, retainApplicantValues(source[key], previous[key], value)]),
    ) as T;
  }
  return Object.is(before, after) && original !== undefined ? (original as T) : after;
}
