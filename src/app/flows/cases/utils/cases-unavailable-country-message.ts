import type { CasesUnavailableCountry } from '../interfaces/cases-unavailable-country.interface';
export function casesUnavailableCountryMessage(
  country: CasesUnavailableCountry | undefined,
  selected: unknown,
): string {
  if (!country || selected) return '';
  return country.name
    ? `The previously selected country (${country.name}) is no longer available.`
    : 'The previously selected country is no longer available.';
}
