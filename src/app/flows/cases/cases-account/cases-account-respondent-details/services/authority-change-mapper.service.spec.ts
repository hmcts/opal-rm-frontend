import { describe, expect, it } from 'vitest';
import { CASES_CENTRAL_AUTHORITY_FIELD_NAMES as fields } from '../../../components/cases-central-authority-form/constants/cases-central-authority-field-names.constant';
import { CURRENT_AUTHORITIES_MOCK } from '../../../../services/opal-maintenance-service/mocks/opal-maintenance-current-authorities.mock';
import { RESPONDENT_ACCOUNT_HEADER_MOCK as header } from '../../../../services/opal-maintenance-service/mocks/opal-maintenance-respondent-account.mock';
import { RESPONDENT_AUTHORITY_MOCKS as data } from '../../../../services/opal-maintenance-service/mocks/opal-maintenance-respondent-authority.mock';
import { AuthorityChangeMapperService } from './authority-change-mapper.service';

describe('Authority change mapping', () => {
  const mapper = new AuthorityChangeMapperService();
  const id = header.respondentAccountId;
  const first = { ...CURRENT_AUTHORITIES_MOCK.refData[0], major_creditor_id: 301 };
  const second = { ...first, major_creditor_id: 302, major_creditor_code: 'B' };
  const read = { body: data.populated, etag: 'W/"12"' };
  const list = { count: 2, refData: [first, second] };
  const entry = { key: 1, ...mapper.toEntry(id, header, read, list) };

  it('preserves the full read independently of the unassociated tab presentation', () => {
    const unassociated = {
      key: 1,
      ...mapper.toEntry(id, header, { ...read, body: data.retainedReferences }, { count: 0, refData: [] }),
    };
    expect(unassociated.items).toEqual([]);
    expect(mapper.toRequest(unassociated, { ...unassociated.form, authorityCleared: false })).toEqual({
      authority: { central_authority_id: null, remo_reference: 'SYN-RETAINED-001', ca_reference: 'SYN-RETAINED-002' },
    });
    expect(mapper.toEntry(id, header, { ...read, body: data.none }, list).form).toEqual({
      [fields.remoReference]: null,
      [fields.centralAuthorityReference]: null,
      [fields.majorCreditorId]: null,
    });
    expect(entry.etag).toBe('W/"12"');
    expect(mapper.toRequest(entry, { ...entry.form, authorityCleared: false }).authority).toEqual({
      central_authority_id: '301',
      remo_reference: 'SYN-REMO-001',
      ca_reference: 'SYN-CA-002',
    });
  });

  it.each([
    [301, 'REMO', 'Mixed-Case'],
    [302, 'REMO', 'CA'],
    [null, 'REMO', 'CA'],
    [null, 'NEW', null],
    [301, '', 'CA'],
    [301, 'REMO', ''],
    [301, '', ''],
    [null, '', ''],
  ] as const)('maps only the complete group for %s, %s, %s', (choice, remo, reference) => {
    expect(
      mapper.toRequest(entry, {
        [fields.majorCreditorId]: choice,
        [fields.remoReference]: remo,
        [fields.centralAuthorityReference]: reference,
        authorityCleared: choice === null,
      }),
    ).toEqual({
      authority: {
        central_authority_id: choice === null ? null : String(choice),
        remo_reference: remo || null,
        ca_reference: reference || null,
      },
    });
  });

  it.each([
    ['   ', '\t ', null, null],
    ['  REMO 1 ', '  Ca-2  ', 'REMO 1', 'Ca-2'],
    [null, '  ', null, null],
  ])('trims references and clears blank values for %s and %s', (remo, reference, expectedRemo, expectedReference) => {
    const request = mapper.toRequest(entry, {
      ...entry.form,
      [fields.remoReference]: remo,
      [fields.centralAuthorityReference]: reference,
      authorityCleared: false,
    });
    expect(request.authority).toEqual({
      central_authority_id: '301',
      remo_reference: expectedRemo,
      ca_reference: expectedReference,
    });
  });

  it('retains one unavailable option without authorising it, an accidental clear or a forged selection', () => {
    const records = [
      { ...first, active: false },
      { ...first, business_unit_id: 9 },
      { ...first, central_authority: false },
      second,
    ];
    const unavailable = { key: 1, ...mapper.toEntry(id, header, read, { count: 4, refData: records }) };
    expect(unavailable.items).toEqual([
      { name: 'B - Central Authority One', value: 302 },
      { value: 301, active: false, name: 'Synthetic Central Authority (unavailable)' },
    ]);
    expect(records).toHaveLength(4);
    for (const choice of [301, 999, null]) {
      expect(() =>
        mapper.toRequest(unavailable, {
          ...unavailable.form,
          [fields.majorCreditorId]: choice,
          authorityCleared: false,
        }),
      ).toThrow('Invalid authority selection');
    }
    expect(
      mapper.toRequest(unavailable, { ...unavailable.form, [fields.majorCreditorId]: 302, authorityCleared: false })
        .authority.central_authority_id,
    ).toBe('302');
  });

  it('blocks cross-account setup and missing versions', () => {
    expect(() => mapper.toEntry(id + 1, header, read, list)).toThrow();
    expect(() =>
      mapper.toEntry(id, header, { ...read, body: { ...data.populated, respondentAccountId: 12 } }, list),
    ).toThrow();
    for (const etag of [null, '', '  ']) expect(() => mapper.toEntry(id, header, { ...read, etag }, list)).toThrow();
  });

  it('rejects malformed and ambiguous lists', () => {
    expect(() => mapper.toEntry(id, header, read, { count: 0, refData: null! })).toThrow();
    for (const override of [
      { major_creditor_id: 0 },
      { major_creditor_id: 1.5 },
      { major_creditor_code: '' },
      { name: ' ' },
      { major_creditor_id: 301 },
      { major_creditor_code: first.major_creditor_code },
    ]) {
      expect(() =>
        mapper.toEntry(id, header, read, { count: 2, refData: [first, { ...second, ...override }] }),
      ).toThrow();
    }
  });
});
