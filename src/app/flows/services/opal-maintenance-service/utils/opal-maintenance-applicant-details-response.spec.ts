import { APPLICANT_ACCOUNT_DETAILS_MOCK as details } from '../mocks/opal-maintenance-applicant-details.mock';
import { decodeApplicantAccountDetails } from './opal-maintenance-applicant-details-response';

// Synthetic contract cases: verify identity and shape at the HTTP boundary, independently of rendering.
describe('Applicant details response boundary', () => {
  const decode = (body: unknown) => decodeApplicantAccountDetails(body, details.applicantAccountId, details);

  it('normalises every internal ID and preserves bank strings with leading zeroes', () => {
    const response = decode({
      ...details,
      applicantAccountId: String(details.applicantAccountId),
      respondentAccountId: String(details.respondentAccountId),
      applicantAccountPartyId: String(details.applicantAccountPartyId),
      partyId: String(details.partyId),
    });
    expect(response).toEqual(details);
    expect(response.bank?.accountNumber).toBe('00123456');
  });

  it.each([
    null,
    [],
    false,
    { ...details, applicantAccountId: 11750 },
    { ...details, respondentAccountId: 11750 },
    { ...details, applicantAccountPartyId: 21750 },
    { ...details, partyId: 31750 },
    { ...details, respondentAccountId: 0 },
    { ...details, applicantAccountPartyId: 0 },
    { ...details, partyId: 0 },
    { ...details, kind: 'unknown' },
    { ...details, name: null },
    { ...details, name: { surname: '' } },
    { ...details, kind: 'organisation', name: { organisationName: '' } },
    { ...details, address: false },
    { ...details, address: { lines: [1] } },
    { ...details, dateOfBirth: '1982-02-30' },
    { ...details, dateOfBirth: '1982-06-08T23:00:00Z' },
    { ...details, dateOfBirth: 42 },
    { ...details, age: -1 },
    { ...details, mainEmail: {} },
    { ...details, restricted: 'true' },
    { ...details, thirdParty: false },
    { ...details, thirdParty: { name: '' } },
    { ...details, thirdParty: { name: 'Synthetic', relationship: {} } },
    { ...details, thirdParty: { name: 'Synthetic', reference: 1 } },
    { ...details, thirdParty: { name: 'Synthetic', address: false } },
    { ...details, bank: false },
    { ...details, bank: { type: 1 } },
    { ...details, bank: { type: 'unknown' } },
    { ...details, bank: { type: 'UK bank account', sortCode: 1122 } },
    { ...details, aliases: {} },
    { ...details, aliases: Array(6).fill({ aliasId: 1, sequence: 1, surname: 'Synthetic' }) },
    { ...details, aliases: [null] },
    { ...details, aliases: [{ aliasId: 0, sequence: 1, surname: 'Synthetic' }] },
    { ...details, aliases: [{ aliasId: 1, sequence: 0, surname: 'Synthetic' }] },
    { ...details, aliases: [{ aliasId: 1, sequence: 6, surname: 'Synthetic' }] },
    { ...details, aliases: [{ aliasId: 1, sequence: 1, surname: '' }] },
    {
      ...details,
      aliases: [
        { aliasId: 1, sequence: 1, surname: 'Synthetic' },
        { aliasId: 1, sequence: 2, surname: 'Other' },
      ],
    },
    {
      ...details,
      aliases: [
        { aliasId: 1, sequence: 1, surname: 'Synthetic' },
        { aliasId: 2, sequence: 1, surname: 'Other' },
      ],
    },
  ])('rejects unsafe, conflicting or malformed details %j', (body) => {
    expect(() => decode(body)).toThrow('Invalid Applicant details response');
  });

  it.each([undefined, null])('accepts optional omissions (%s) without inventing banking', (absent) => {
    const body = {
      ...details,
      age: absent,
      aliases: absent,
      dateOfBirth: absent,
      restricted: absent,
      thirdParty: absent,
      bank: absent,
    };
    expect(decode(body)).toEqual(body);
  });

  it.each([
    { bank: { type: 'None or not applicable' }, age: 0, aliases: [] },
    { bank: { type: 'Non-UK bank account', iban: 'SYNTHETIC-IBAN' }, dateOfBirth: '2000-02-29' },
    {
      kind: 'organisation',
      name: { organisationName: 'Synthetic organisation' },
      thirdParty: { name: 'Synthetic representative' },
    },
  ])('accepts valid conditional fields %j', (override) => {
    expect(decode({ ...details, ...override })).toEqual({ ...details, ...override });
  });

  it('validates a Refresh candidate by account and shape before the parent matches its new Header', () => {
    const replacement = { ...details, partyId: details.partyId + 1 };
    expect(decodeApplicantAccountDetails(replacement, details.applicantAccountId, null)).toEqual(replacement);
    expect(() =>
      decodeApplicantAccountDetails(
        { ...replacement, applicantAccountId: details.applicantAccountId + 1 },
        details.applicantAccountId,
        null,
      ),
    ).toThrow();
    expect(() =>
      decodeApplicantAccountDetails({ ...replacement, name: null }, details.applicantAccountId, null),
    ).toThrow();
    expect(() =>
      decodeApplicantAccountDetails({ ...replacement, partyId: null }, details.applicantAccountId, null),
    ).toThrow();
  });
  it('normalises edit-only country IDs without imposing them on legacy read-only responses', () => {
    const body = {
      ...details,
      address: { lines: ['1 Example Road'], countryId: '826' },
      thirdParty: { name: 'Example', address: { lines: ['2 Example Road'], countryId: '250' } },
    };
    const decoded = decodeApplicantAccountDetails(body, 11749, details);
    expect(decoded.address?.countryId).toBe(826);
    expect(decoded.thirdParty?.address?.countryId).toBe(250);
    for (const countryId of [0, -1, 1.5, 'invalid'])
      expect(() =>
        decodeApplicantAccountDetails({ ...body, address: { ...body.address, countryId } }, 11749, details),
      ).toThrow('Invalid Applicant country identifier');
    expect(
      decodeApplicantAccountDetails({ ...body, address: { ...body.address, countryId: null } }, 11749, details).address
        ?.countryId,
    ).toBeNull();
  });
});
