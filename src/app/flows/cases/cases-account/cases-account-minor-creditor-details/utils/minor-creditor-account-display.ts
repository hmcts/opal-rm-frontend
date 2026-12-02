import type { MinorCreditorAccountName } from '../../../services/opal-maintenance-service/interfaces/opal-maintenance-minor-creditor-account.interface';

export function minorCreditorAccountDisplayName(value: MinorCreditorAccountName, organisation = false): string {
  if (organisation) return value.organisationName ?? '';
  return [value.title, value.forenames, value.surname?.toUpperCase()].filter(Boolean).join(' ');
}
