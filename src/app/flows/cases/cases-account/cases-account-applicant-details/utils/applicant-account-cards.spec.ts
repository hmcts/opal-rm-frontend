import { APPLICANT_ACCOUNT_DETAILS_MOCK as details } from '../../../../services/opal-maintenance-service/mocks/opal-maintenance-applicant-details.mock';
import { applicantAccountCards } from './applicant-account-cards';

describe('Applicant card presentation', () => {
  it('orders individual identity and aliases, keeps date-only values and service-supplied age zero', () => {
    const cards = applicantAccountCards({
      ...details,
      age: 0,
      aliases: [
        { aliasId: 2, sequence: 2, forenames: 'Second', surname: 'Alias' },
        { aliasId: 1, sequence: 1, forenames: 'First', surname: 'Alias' },
      ],
    });
    expect(cards.map((card) => card.section)).toEqual([
      'party-details',
      'contact-details',
      'third-party-details',
      'bank-details',
      'restrictions',
    ]);
    expect(cards[0].rows.find((row) => row.label === 'Aliases')?.lines).toEqual(['First ALIAS', 'Second ALIAS']);
    expect(cards[0].rows.find((row) => row.label === 'Date of birth')?.lines).toEqual(['08 June 1982 (Age 0)']);
    expect(cards[4].rows.at(-1)?.lines).toEqual(['Synthetic restriction reason']);
  });

  it('distinguishes missing fields, absent optional groups and withheld bank information', () => {
    const cards = applicantAccountCards({
      ...details,
      dateOfBirth: null,
      age: null,
      aliases: null,
      thirdParty: null,
      bank: null,
      restricted: false,
    });
    expect(cards[0].rows.find((row) => row.label === 'Date of birth')?.lines).toEqual([]);
    expect(cards[0].rows.find((row) => row.label === 'Aliases')?.lines).toEqual([]);
    expect(cards[2].rows).toEqual([]);
    expect(cards[3]).toMatchObject({
      canChange: false,
      rows: [],
      message: 'You do not have permission to view bank details on this account',
    });
    expect(cards[4].rows).toEqual([{ label: 'Restrict personal information', lines: ['No'] }]);
  });

  it.each([
    { restricted: true, lines: ['Yes'] },
    { restricted: false, lines: ['No'] },
    { restricted: null, lines: [] },
    { restricted: undefined, lines: [] },
  ])('shows restriction $restricted as $lines without inventing No', ({ restricted, lines }) => {
    const card = applicantAccountCards({ ...details, restricted })[4];
    expect(card.rows[0]).toEqual({ label: 'Restrict personal information', lines });
    expect(card.rows.some((row) => row.label === 'Reason for restriction')).toBe(restricted === true);
  });

  it('formats a calendar date without inventing an absent age', () => {
    const card = applicantAccountCards({ ...details, age: undefined })[0];
    expect(card.rows.find((row) => row.label === 'Date of birth')?.lines).toEqual(['08 June 1982']);
  });

  it.each(['UK bank account', 'Non-UK bank account', 'None or not applicable'] as const)(
    'maps only the selected %s bank fields',
    (type) => {
      const card = applicantAccountCards({
        ...details,
        bank: {
          ...details.bank!,
          type,
          bic: 'SYNTHETIC-BIC',
          iban: 'SYNTHETIC-IBAN',
          bankName: 'Synthetic bank',
          branchCode: '0001',
        },
      }).find((card) => card.section === 'bank-details')!;
      expect(card.canChange).toBe(true);
      expect(card.rows[0]).toEqual({ label: 'Type of bank account', lines: [type] });
      if (type === 'None or not applicable') expect(card.rows).toHaveLength(1);
      if (type === 'UK bank account') {
        expect(card.rows).toHaveLength(5);
        expect(card.rows.some((row) => row.label === 'BIC or SWIFT code')).toBe(false);
        expect(card.rows.find((row) => row.label === 'Sort code')?.lines).toEqual(['001122']);
      }
      if (type === 'Non-UK bank account') {
        expect(card.rows).toHaveLength(8);
        expect(card.rows.find((row) => row.label === 'IBAN')?.lines).toEqual(['SYNTHETIC-IBAN']);
        expect(card.rows.find((row) => row.label === 'Account number')?.lines).toEqual(['00123456']);
      }
    },
  );

  it('keeps organisation identity and contact but excludes every individual-only card and row', () => {
    const cards = applicantAccountCards({
      ...details,
      kind: 'organisation',
      name: { organisationName: 'Synthetic authority' },
      foreignAuthorityReference: 'REF-001',
    });
    expect(cards.map((card) => card.title)).toEqual(['Applicant details', 'Contact details', 'Bank details']);
    expect(cards[0].rows).toEqual([
      { label: 'Organisation name', lines: ['Synthetic authority'] },
      { label: 'Foreign authority reference', lines: ['REF-001'] },
    ]);
  });
});
