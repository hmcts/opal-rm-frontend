import {
  APPLICANT_ACCOUNT_AT_A_GLANCE_MOCK as summary,
  APPLICANT_ACCOUNT_HEADER_MOCK as header,
} from '../mocks/opal-maintenance-applicant-account.mock';
import {
  normaliseApplicantAccountIds,
  isApplicantAccountAtAGlance,
  isApplicantAccountHeader,
} from './opal-maintenance-applicant-account-response';

describe('Applicant account response validation', () => {
  const id = header.applicantAccountId;

  it.each([null, undefined, [], 'Synthetic Applicant', 11749, false])(
    'rejects a non-object wire response %j on either read',
    (response) => {
      const normalised = normaliseApplicantAccountIds(response);
      expect(isApplicantAccountHeader(normalised, id)).toBe(false);
      expect(isApplicantAccountAtAGlance(normalised, id)).toBe(false);
    },
  );

  it.each([
    { applicantAccountId: '11750' },
    { respondentAccountId: '0' },
    { respondentAccountId: '9007199254740993' },
    { respondentAccountId: '1e3' },
    { respondentAccountId: ' ' },
  ])('rejects a mismatched or malformed wire ID %j on either read', (ids) => {
    expect(isApplicantAccountHeader(normaliseApplicantAccountIds({ ...header, ...ids }), id)).toBe(false);
    expect(isApplicantAccountAtAGlance(normaliseApplicantAccountIds({ ...summary, ...ids }), id)).toBe(false);
  });

  it.each([
    null,
    { ...header, name: 'Synthetic Applicant' },
    { ...header, awaitingPayout: undefined },
    { ...header, awaitingPayout: Number.POSITIVE_INFINITY },
    { ...header, isCreditor: false },
  ])('rejects an invalid header response %#', (response) => {
    expect(isApplicantAccountHeader(response, id)).toBe(false);
  });

  it('accepts an organisation without a payout when it is not a creditor', () => {
    expect(
      isApplicantAccountHeader(
        {
          ...header,
          kind: 'organisation',
          name: { organisationName: 'Synthetic Agency' },
          isCreditor: false,
          awaitingPayout: undefined,
        },
        id,
      ),
    ).toBe(true);
  });

  it.each([true, false, null])('accepts the linked Respondent restriction flag %s', (restricted) => {
    const respondent = { ...summary.respondent, restricted };
    expect(isApplicantAccountAtAGlance({ ...summary, respondent }, id)).toBe(true);
  });

  it.each([
    { applicant: null },
    { respondent: [] },
    { respondent: { ...summary.respondent, restricted: 'false' } },
    { applicant: { ...summary.applicant, address: 'Synthetic address' } },
  ])('rejects an invalid overview response %#', (overrides) => {
    expect(isApplicantAccountAtAGlance({ ...summary, ...overrides }, id)).toBe(false);
  });

  it.each(['2025-02-29', '2025-04-31'])('rejects a date of birth that does not exist (%s)', (dateOfBirth) => {
    expect(isApplicantAccountAtAGlance({ ...summary, applicant: { ...summary.applicant, dateOfBirth } }, id)).toBe(
      false,
    );
  });

  it('accepts an individual overview without an address', () => {
    expect(
      isApplicantAccountAtAGlance({ ...summary, applicant: { ...summary.applicant, address: undefined } }, id),
    ).toBe(true);
  });
});
