import { MINOR_CREDITOR_ACCOUNT_DETAILS_MOCK as details } from '../../../../services/opal-maintenance-service/mocks/opal-maintenance-minor-creditor-details.mock';
import { minorCreditorAccountRows as rows } from './minor-creditor-account-rows';

describe('Minor Creditor combined card rows', () => {
  it('keeps identity, full international address and UK fields in the agreed order', () => {
    expect(rows(details)).toEqual([
      { label: 'Name', lines: ['Ms Synthetic EXAMPLE'] },
      { label: 'Address', lines: ['1 Example Road', 'Example Town', '00-001', 'Poland'] },
      { label: 'Type of bank account', lines: ['UK bank account'] },
      { label: 'Name on account', lines: ['Synthetic payee'] },
      { label: 'Sort code', lines: ['001122'] },
      { label: 'Account number', lines: ['00001234'] },
      { label: 'Payment reference', lines: ['Synthetic payment'] },
    ]);
  });
  it('keeps organisation names, optional empty values and explicit None distinct', () => {
    const result = rows({
      ...details,
      kind: 'organisation',
      name: { organisationName: 'Synthetic authority' },
      address: null,
      bank: { type: 'None or not applicable' },
    });
    expect(result).toEqual([
      { label: 'Name', lines: ['Synthetic authority'] },
      { label: 'Address', lines: [] },
      { label: 'Type of bank account', lines: ['None or not applicable'] },
    ]);
  });
  it.each(['UK bank account', 'Non-UK bank account'] as const)(
    'keeps %s type and common rows when nested details are withheld',
    (type) => {
      expect(rows({ ...details, bank: { type } })).toHaveLength(3);
      expect(rows({ ...details, bank: { type, details: null } })[2].lines).toEqual([type]);
    },
  );
  it.each([{ bic: 'SYNTHETIC-BIC' }, { iban: 'SYNTHETIC-IBAN' }, { bic: 'SYNTHETIC-BIC', iban: 'SYNTHETIC-IBAN' }])(
    'suppresses every fallback field when either identifier is present: %j',
    (identifiers) => {
      const result = rows({
        ...details,
        bank: {
          type: 'Non-UK bank account',
          details: { ...identifiers, bankName: 'Must not show', branchCode: '0001', accountNumber: '00001234' },
        },
      });
      expect(result.slice(3).map((row) => row.label)).toEqual([
        'Name on account',
        'BIC or SWIFT code',
        'IBAN',
        'Payment reference',
      ]);
      expect(result.some((row) => row.lines.includes('Must not show'))).toBe(false);
    },
  );
  it.each([{}, { bic: null, iban: '' }, { bic: ' ', iban: '\t' }])(
    'shows identifier dashes and available fallbacks when neither identifier is supplied: %j',
    (identifiers) => {
      const result = rows({
        ...details,
        bank: {
          type: 'Non-UK bank account',
          details: { ...identifiers, bankName: 'Synthetic bank', accountNumber: '00001234' },
        },
      });
      expect(result.slice(3)).toEqual([
        { label: 'Name on account', lines: [] },
        { label: 'BIC or SWIFT code', lines: [] },
        { label: 'IBAN', lines: [] },
        { label: 'Payment reference', lines: [] },
        { label: 'Bank name', lines: ['Synthetic bank'] },
        { label: 'Branch code or sort code', lines: [] },
        { label: 'Account number', lines: ['00001234'] },
      ]);
    },
  );
});
