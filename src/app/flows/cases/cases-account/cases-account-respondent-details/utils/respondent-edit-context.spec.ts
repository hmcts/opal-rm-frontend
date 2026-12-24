import { describe, expect, it } from 'vitest';
import { RESPONDENT_ACCOUNT_HEADER_MOCK as header } from '../../../../services/opal-maintenance-service/mocks/opal-maintenance-respondent-account.mock';
import { RESPONDENT_EDIT_PARTY_MOCK as party } from '../../../../services/opal-maintenance-service/mocks/opal-maintenance-respondent-edit.mock';
import { assertRespondentEditContext } from './respondent-edit-context';

describe('Respondent writable context', () => {
  it('accepts complete context with a token', () => {
    expect(() => assertRespondentEditContext(header, { body: party, etag: '"opaque"' })).not.toThrow();
    expect(() =>
      assertRespondentEditContext(header, {
        body: { ...party, aliases: undefined, thirdParty: null, employment: undefined },
        etag: 'token',
      }),
    ).not.toThrow();
  });
  it.each(['respondentAccountId', 'respondentAccountPartyId', 'partyId'] as const)(
    'rejects mismatched %s independently of matching tags',
    (key) => {
      expect(() =>
        assertRespondentEditContext(header, { body: { ...party, [key]: party[key] + 1 }, etag: '"opaque"' }),
      ).toThrow();
    },
  );
  it.each([null, '', ' '])('refuses missing governing token %s', (etag) => {
    expect(() => assertRespondentEditContext(header, { body: party, etag })).toThrow();
  });
  it.each(['address', 'thirdParty', 'employment'] as const)(
    'requires an authoritative address and country for %s',
    (key) => {
      for (const address of [null, { lines: [] }, { lines: [' '] }, { lines: ['1 Example Road'], countryId: 0 }]) {
        const changed = key === 'address' ? { ...party, address } : { ...party, [key]: { ...party[key], address } };
        expect(() => assertRespondentEditContext(header, { body: changed, etag: 'token' })).toThrow();
      }
    },
  );
  it('rejects duplicate or excessive existing aliases', () => {
    const alias = party.aliases![0];
    for (const aliases of [
      [alias, alias],
      [alias, { ...alias, aliasId: 999 }],
      Array.from({ length: 6 }, () => alias),
    ]) {
      expect(() => assertRespondentEditContext(header, { body: { ...party, aliases }, etag: 'token' })).toThrow();
    }
  });
});
