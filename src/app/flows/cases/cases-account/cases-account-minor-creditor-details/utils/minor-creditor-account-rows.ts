import type { MinorCreditorAccountDetails } from '../../../../services/opal-maintenance-service/interfaces/opal-maintenance-minor-creditor-details.interface';
import { accountDetailsAddressRow, accountDetailsRow } from '../../utils/account-details-rows';
import {
  accountDetailsUkBankRows,
  accountDetailsNonUkBankRows,
  accountDetailsFallbackBankRows,
} from '../../utils/account-details-bank-rows';
import { minorCreditorAccountDisplayName } from './minor-creditor-account-display';

export function minorCreditorAccountRows(details: MinorCreditorAccountDetails) {
  const { bank } = details;
  const rows = [
    accountDetailsRow('Name', minorCreditorAccountDisplayName(details)),
    accountDetailsAddressRow(details.address),
    accountDetailsRow('Type of bank account', bank.type),
  ];
  if (bank.type === 'None or not applicable' || !bank.details) return rows;
  if (bank.type === 'UK bank account') return [...rows, ...accountDetailsUkBankRows(bank.details)];
  rows.push(...accountDetailsNonUkBankRows(bank.details));
  if (!bank.details.bic?.trim() && !bank.details.iban?.trim())
    rows.push(...accountDetailsFallbackBankRows(bank.details));
  return rows;
}
