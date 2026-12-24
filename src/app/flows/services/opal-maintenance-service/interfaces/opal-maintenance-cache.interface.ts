import type { Observable } from 'rxjs';
import type { IOpalMaintenanceApplicationReferenceDataResponse } from './opal-maintenance-application-reference-data-response.interface';
import type { IOpalMaintenanceCountryReferenceDataResponse } from './opal-maintenance-country-reference-data-response.interface';
import type { IOpalMaintenanceMajorCreditorReferenceDataResponse } from './opal-maintenance-major-creditor-reference-data-response.interface';
import type { IOpalMaintenanceResultDetail } from './opal-maintenance-result-detail.interface';
import type { IOpalMaintenanceResultReferenceDataResponse } from './opal-maintenance-result-reference-data-response.interface';

export interface IOpalMaintenanceCache {
  countries: Map<boolean | null, Observable<IOpalMaintenanceCountryReferenceDataResponse>>;
  majorCreditors: Map<string, Observable<IOpalMaintenanceMajorCreditorReferenceDataResponse>>;
  applications: Map<string, Observable<IOpalMaintenanceApplicationReferenceDataResponse>>;
  results: Map<string, Observable<IOpalMaintenanceResultReferenceDataResponse>>;
  result: Map<string, Observable<IOpalMaintenanceResultDetail | null>>;
}
