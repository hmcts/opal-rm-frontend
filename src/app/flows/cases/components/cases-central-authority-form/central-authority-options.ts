import type { IOpalMaintenanceMajorCreditorReferenceDataItem } from '../../../services/opal-maintenance-service/interfaces/opal-maintenance-major-creditor-reference-data-item.interface';

export function centralAuthorityOptions(records: readonly IOpalMaintenanceMajorCreditorReferenceDataItem[]) {
  return records.map((record) => ({
    value: record.major_creditor_id,
    ...(record.active === false ? { active: false } : {}),
    name: `${record.major_creditor_code} - ${record.name}`,
  }));
}
