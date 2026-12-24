import type { IOpalMaintenanceMajorCreditorReferenceDataResponse } from '../interfaces/opal-maintenance-major-creditor-reference-data-response.interface';

export const CURRENT_AUTHORITIES_MOCK: IOpalMaintenanceMajorCreditorReferenceDataResponse = {
  count: 1,
  refData: [
    {
      major_creditor_id: 901,
      business_unit_id: 44,
      major_creditor_code: '0123',
      name: 'Central Authority One',
      address_line_1: '1 Test Street',
      address_line_2: null,
      address_line_3: null,
      address_line_4: null,
      address_line_5: null,
      postcode: null,
      country_id: null,
      country_name: null,
      contact_name: null,
      contact_email: null,
      active: true,
      central_authority: true,
    },
  ],
};
