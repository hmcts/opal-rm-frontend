import { casesUnavailableCountryMessage } from './cases-unavailable-country-message';
describe('unavailable country guidance', () => {
  it('distinguishes unavailable, unnamed and replaced selections', () => {
    expect(casesUnavailableCountryMessage(undefined, null)).toBe('');
    expect(casesUnavailableCountryMessage({ id: 999, name: 'Example country' }, null)).toBe(
      'The previously selected country (Example country) is no longer available.',
    );
    expect(casesUnavailableCountryMessage({ id: 999, name: null }, '')).toBe(
      'The previously selected country is no longer available.',
    );
    expect(casesUnavailableCountryMessage({ id: 999, name: null }, 1)).toBe('');
  });
});
