import { describe, expect, it } from 'vitest';
import { RESPONDENT_ACCOUNT_HEADER_MOCK as header } from '../../../../services/opal-maintenance-service/mocks/opal-maintenance-respondent-account.mock';
import { isRespondentAccountHeaderSummary } from '../../../../services/opal-maintenance-service/utils/opal-maintenance-respondent-account-response';
import { prepareCaseTypeChange } from './case-type-change.resolver';

describe('Case type admission', () => {
  const id = header.respondentAccountId;
  it.each(['REMO In', 'REMO Out', 'REMO Out (CMS)', null] as const)(
    'retains the owning unit, ETag and %s',
    (caseType) => {
      const body = { ...header, businessUnitId: 9, caseType };
      expect(isRespondentAccountHeaderSummary(body, id)).toBe(true);
      expect(prepareCaseTypeChange(id, { body, etag: '"7"' })).toEqual({ header: body, etag: '"7"' });
    },
  );

  it.each([undefined, 'Unknown', 'remo in', 123])('rejects %s at the Header decoder', (caseType) => {
    expect(isRespondentAccountHeaderSummary({ ...header, caseType }, id)).toBe(false);
  });

  it.each([null, '', '  '])('never opens without a version (%s)', (etag) => {
    expect(() => prepareCaseTypeChange(id, { body: header, etag })).toThrow();
  });

  it('rejects another account even with a valid token', () => {
    expect(() => prepareCaseTypeChange(id + 1, { body: header, etag: '"7"' })).toThrow();
  });
});
