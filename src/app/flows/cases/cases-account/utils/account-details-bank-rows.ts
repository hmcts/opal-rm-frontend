import type { AccountDetailsBankFields } from '../../../services/opal-maintenance-service/interfaces/opal-maintenance-account-bank-fields.interface';
import { accountDetailsRow as row } from './account-details-rows';

export function accountDetailsUkBankRows(bank: AccountDetailsBankFields) {
  return [
    row('Name on account', bank.nameOnAccount),
    row('Sort code', bank.sortCode),
    row('Account number', bank.accountNumber),
    row('Payment reference', bank.paymentReference),
  ];
}

export function accountDetailsNonUkBankRows(bank: AccountDetailsBankFields) {
  return [
    row('Name on account', bank.nameOnAccount),
    row('BIC or SWIFT code', bank.bic),
    row('IBAN', bank.iban),
    row('Payment reference', bank.paymentReference),
  ];
}

export function accountDetailsFallbackBankRows(bank: AccountDetailsBankFields) {
  return [
    row('Bank name', bank.bankName),
    row('Branch code or sort code', bank.branchCode),
    row('Account number', bank.accountNumber),
  ];
}
