import type { IOpalMaintenanceCountryReferenceDataResponse } from '../interfaces/opal-maintenance-country-reference-data-response.interface';
export const APPLICANT_EDIT_COUNTRIES_MOCK: IOpalMaintenanceCountryReferenceDataResponse = {
  count: 2,
  refData: [
    { country_id: 826, country_name: 'United Kingdom', cjs_code: 826, date_used_from: '2020-01-01', active: true },
    {
      country_id: 999,
      country_name: 'Unavailable example',
      cjs_code: 999,
      date_used_from: '2020-01-01',
      active: false,
    },
  ],
};
