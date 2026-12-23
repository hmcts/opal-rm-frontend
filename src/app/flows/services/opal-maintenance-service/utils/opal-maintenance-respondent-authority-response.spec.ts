import { RESPONDENT_AUTHORITY_MOCKS as mocks } from '../mocks/opal-maintenance-respondent-authority.mock';
import {
  isRespondentAccountAuthority,
  normaliseRespondentAuthorityIds,
} from './opal-maintenance-respondent-authority-response';

describe('Respondent Authority response boundary', () => {
  const decode = (body: unknown, id = 11748) => isRespondentAccountAuthority(normaliseRespondentAuthorityIds(body), id);
  it.each(Object.entries(mocks))('accepts %s without changing references', (_name, body) => {
    const original = structuredClone(body);
    expect(decode(body)).toBe(true);
    expect(body).toEqual(original);
  });
  it('normalises supported account and selected-authority string IDs without mutating the wire payload', () => {
    const body = {
      respondentAccountId: '11748',
      authority: { ...mocks.populated.authority, centralAuthorityId: '301' },
    };
    expect(normaliseRespondentAuthorityIds(body)).toEqual(mocks.populated);
    expect(body.respondentAccountId).toBe('11748');
    expect(decode(body)).toBe(true);
  });
  it.each([undefined, null])('normalises absent selection %s and retains saved references', (id) => {
    const body = {
      respondentAccountId: '11748',
      authority: { centralAuthorityId: id, remoReference: 'SYN-RETAINED', centralAuthorityReference: null },
    };
    expect(decode(body)).toBe(true);
    expect(normaliseRespondentAuthorityIds(body)).toEqual({
      ...body,
      respondentAccountId: 11748,
      authority: { ...body.authority, centralAuthorityId: null },
    });
  });
  it.each([null, [], 1, 'data', {}, { respondentAccountId: 11748 }, { respondentAccountId: 11748, authority: [] }])(
    'rejects malformed root/group %j',
    (body) => {
      expect(decode(body)).toBe(false);
    },
  );
  it.each([0, -1, 1.5, Number.MAX_SAFE_INTEGER + 1, 'abc', '', '01', {}, null, undefined])(
    'rejects invalid account ID %j',
    (id) => {
      expect(decode({ ...mocks.populated, respondentAccountId: id })).toBe(false);
    },
  );
  it('rejects a response for a different account', () => expect(decode(mocks.populated, 11749)).toBe(false));
  it.each([0, -1, 1.5, Number.MAX_SAFE_INTEGER + 1, '', 'bad', '01', {}])(
    'does not turn invalid selected ID %j into no selection',
    (id) => {
      expect(decode({ ...mocks.populated, authority: { ...mocks.populated.authority, centralAuthorityId: id } })).toBe(
        false,
      );
    },
  );
  it.each([undefined, null, '', ' ', 42])('requires a selected name (%j)', (name) => {
    expect(
      decode({ ...mocks.populated, authority: { ...mocks.populated.authority, centralAuthorityName: name } }),
    ).toBe(false);
  });
  it.each(['remoReference', 'centralAuthorityReference'])('validates optional %s independently', (key) => {
    for (const value of [undefined, null, '', 'SYN-REFERENCE'])
      expect(decode({ ...mocks.populated, authority: { ...mocks.populated.authority, [key]: value } })).toBe(true);
    expect(decode({ ...mocks.populated, authority: { ...mocks.populated.authority, [key]: {} } })).toBe(false);
  });
  it('rejects a name without a selected authority', () => {
    expect(decode({ ...mocks.none, authority: { centralAuthorityName: 'Unexpected name' } })).toBe(false);
  });
});
