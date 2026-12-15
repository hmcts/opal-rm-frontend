import type { IOpalMaintenanceCountryReferenceDataResponse } from 'src/app/flows/cases/services/opal-maintenance-service/interfaces/opal-maintenance-country-reference-data-response.interface';

export const respondentChangeCountries: IOpalMaintenanceCountryReferenceDataResponse = {
  count: 1,
  refData: [{ country_id: 1, country_name: 'Poland', cjs_code: 1, date_used_from: '2020-01-01', active: true }],
};
