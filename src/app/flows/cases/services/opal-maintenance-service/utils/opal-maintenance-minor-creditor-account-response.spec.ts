import { MINOR_CREDITOR_ACCOUNT_AT_A_GLANCE_MOCK as summary } from '../mocks/opal-maintenance-minor-creditor-account.mock';
import { isMinorCreditorAccountAtAGlance } from './opal-maintenance-minor-creditor-account-response';

describe('Minor Creditor linked Respondent restriction validation', () => {
  it.each([true, false, null, undefined])('accepts the restriction flag %s', (restricted) => {
    const respondent = { ...summary.respondent!, restricted };
    expect(isMinorCreditorAccountAtAGlance({ ...summary, respondent }, summary.creditorAccountId)).toBe(true);
  });

  it.each(['true', 'false', 0, 1, {}, []])('rejects a malformed restriction flag %j', (restricted) => {
    const respondent = { ...summary.respondent!, restricted };
    expect(isMinorCreditorAccountAtAGlance({ ...summary, respondent }, summary.creditorAccountId)).toBe(false);
  });
});
