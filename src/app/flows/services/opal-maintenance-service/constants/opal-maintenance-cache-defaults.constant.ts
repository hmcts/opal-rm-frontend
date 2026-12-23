import type { IOpalMaintenanceCache } from '../interfaces/opal-maintenance-cache.interface';

export const OPAL_MAINTENANCE_CACHE_DEFAULTS: IOpalMaintenanceCache = {
  countries: new Map(),
  majorCreditors: new Map(),
  applications: new Map(),
  results: new Map(),
  result: new Map(),
};
