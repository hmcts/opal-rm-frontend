import {
  accountDetailsUkBankRows,
  accountDetailsNonUkBankRows,
  accountDetailsFallbackBankRows,
} from './account-details-bank-rows';

const fields = {
  nameOnAccount: 'Synthetic payee',
  sortCode: '001122',
  accountNumber: '00001234',
  paymentReference: 'Synthetic reference',
  bic: 'SYNTHETIC-BIC',
  iban: 'SYNTHETIC-IBAN',
  bankName: 'Synthetic bank',
  branchCode: '001',
};

describe('Shared account bank rows', () => {
  it.each([
    {
      mapper: accountDetailsUkBankRows,
      values: [
        ['Name on account', 'Synthetic payee'],
        ['Sort code', '001122'],
        ['Account number', '00001234'],
        ['Payment reference', 'Synthetic reference'],
      ],
    },
    {
      mapper: accountDetailsNonUkBankRows,
      values: [
        ['Name on account', 'Synthetic payee'],
        ['BIC or SWIFT code', 'SYNTHETIC-BIC'],
        ['IBAN', 'SYNTHETIC-IBAN'],
        ['Payment reference', 'Synthetic reference'],
      ],
    },
    {
      mapper: accountDetailsFallbackBankRows,
      values: [
        ['Bank name', 'Synthetic bank'],
        ['Branch code or sort code', '001'],
        ['Account number', '00001234'],
      ],
    },
  ])('preserves labels, values and order in $mapper.name', ({ mapper, values }) => {
    expect(mapper(fields)).toEqual(values.map(([label, value]) => ({ label, lines: [value] })));
    expect(mapper({}).every((row) => row.lines.length === 0)).toBe(true);
  });
});
