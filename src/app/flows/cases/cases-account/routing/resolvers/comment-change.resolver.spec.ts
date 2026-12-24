import { describe, expect, it } from 'vitest';
import {
  RESPONDENT_ACCOUNT_AT_A_GLANCE_MOCK as summary,
  RESPONDENT_ACCOUNT_HEADER_MOCK as header,
} from '../../../../services/opal-maintenance-service/mocks/opal-maintenance-respondent-account.mock';
import { isRespondentAccountAtAGlance } from '../../../../services/opal-maintenance-service/utils/opal-maintenance-respondent-account-response';
import { prepareCommentChange } from './comment-change.resolver';

describe('Comment change context', () => {
  const id = header.respondentAccountId;
  it.each([undefined, null, '   ', '  One  two\nthree  '])('prepares a trimmed baseline for %j', (comment) => {
    const body = { ...summary, comment };
    expect(isRespondentAccountAtAGlance(body, id)).toBe(true);
    expect(prepareCommentChange(id, header, { body, etag: '"7"' })).toEqual({
      header,
      original: comment?.trim() ?? '',
      etag: '"7"',
    });
  });

  it('refuses malformed comments at the summary boundary', () => {
    expect(isRespondentAccountAtAGlance({ ...summary, comment: {} }, id)).toBe(false);
  });

  it.each([null, '', '  '])('rejects an unusable summary version (%j)', (etag) => {
    expect(() => prepareCommentChange(id, header, { body: summary, etag })).toThrow();
  });

  it('requires all three account identities to match', () => {
    const read = { body: summary, etag: '"7"' };
    expect(() => prepareCommentChange(id + 1, header, read)).toThrow();
    expect(() => prepareCommentChange(id, { ...header, respondentAccountId: id + 1 }, read)).toThrow();
    expect(() =>
      prepareCommentChange(id, header, { ...read, body: { ...summary, respondentAccountId: id + 1 } }),
    ).toThrow();
  });
});
