import {
  APPLICANT_ACCOUNT_AT_A_GLANCE_MOCK as summary,
  APPLICANT_ACCOUNT_HEADER_MOCK as header,
} from '../mocks/opal-maintenance-applicant-account.mock';
import { isApplicantAccountAtAGlance, isApplicantAccountHeader } from './opal-maintenance-applicant-account-response';

describe('Applicant account response validation', () => {
  const id = header.applicantAccountId;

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

  it.each([
    { applicant: null },
    { respondent: [] },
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
