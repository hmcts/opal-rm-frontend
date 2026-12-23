import type { AccountDetailsSummaryRow } from '../interfaces/account-details-summary-row.interface';
import type { AccountDetailsAddress } from '../../../services/opal-maintenance-service/interfaces/opal-maintenance-account-address.interface';

export function accountDetailsRow(label: string, ...values: (string | null | undefined)[]): AccountDetailsSummaryRow {
  return { label, lines: values.flatMap((value) => (value?.trim() ? [value.trim()] : [])) };
}

export function accountDetailsAddressRow(address: AccountDetailsAddress | null | undefined): AccountDetailsSummaryRow {
  return accountDetailsRow('Address', ...(address?.lines ?? []), address?.postcode, address?.country);
}
