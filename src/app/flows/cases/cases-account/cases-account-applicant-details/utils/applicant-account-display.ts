import type { ApplicantAccountName } from '../../../../services/opal-maintenance-service/interfaces/opal-maintenance-applicant-account.interface';

export function applicantAccountDisplayName(value: ApplicantAccountName, organisation = false): string {
  if (organisation) return value.organisationName ?? '';
  return [value.title, value.forenames, value.surname?.toUpperCase()].filter(Boolean).join(' ');
}
