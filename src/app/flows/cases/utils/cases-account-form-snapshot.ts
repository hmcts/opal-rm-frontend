/** Compare fixed-order form controls and mapped alias rows, preserving blanks and disabled fields. */
export function casesAccountFormSnapshot(values: object, thirdPartyCountryId?: string): string {
  return JSON.stringify(values, (key, value: unknown) => {
    // The third-party select returns a string even when populated with a numeric ID.
    if (key === thirdPartyCountryId && typeof value === 'number') return String(value);
    return value ?? '';
  });
}
