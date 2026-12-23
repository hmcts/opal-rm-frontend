import { accountDate } from '../../utils/account-details-date';
import type {
  RespondentAccountAtAGlance,
  RespondentAccountHeaderSummary,
  RespondentAccountName,
} from '../../../../services/opal-maintenance-service/interfaces/opal-maintenance-respondent-account.interface';

export interface AccountDisplayRow {
  label: string;
  value: string | null;
  link?: readonly (string | number)[];
}

export function accountDisplayName(name: RespondentAccountName): string {
  return [name.title, name.forenames, name.surname.toLocaleUpperCase('en-GB')].filter(Boolean).join(' ');
}

const currency = new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP' });
export function headerRows(header: RespondentAccountHeaderSummary): AccountDisplayRow[] {
  return [
    { label: 'Arrears', value: currency.format(header.arrears) },
    { label: 'Balance', value: currency.format(header.balance) },
    { label: 'Date arrears updated', value: accountDate(header.arrearsUpdatedDate) },
    { label: 'Case type', value: header.caseType ?? 'Unknown' },
  ];
}

export function respondentRows(summary: RespondentAccountAtAGlance): AccountDisplayRow[] {
  const { name, dateOfBirth, address, mainEmail } = summary.respondent;
  const addressText = address
    ? [...address.lines, address.postcode, address.country].filter((line) => line?.trim()).join('\n')
    : null;
  return [
    { label: 'Name', value: accountDisplayName(name) },
    { label: 'Date of birth', value: accountDate(dateOfBirth) },
    { label: 'Address', value: addressText || null },
    { label: 'Main email address', value: mainEmail?.trim() || null },
  ];
}

export function applicantRows(
  summary: RespondentAccountAtAGlance,
  link?: AccountDisplayRow['link'],
): AccountDisplayRow[] {
  const applicant = summary.applicant;
  const name = applicant?.kind === 'individual' ? accountDisplayName(applicant.name) : applicant?.organisationName;
  return [
    { label: 'Applicant account', value: applicant?.accountNumber?.trim() || null, ...(link ? { link } : {}) },
    { label: 'Applicant name', value: name ?? null },
  ];
}
