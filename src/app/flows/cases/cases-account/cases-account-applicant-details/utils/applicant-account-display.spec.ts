import { applicantAccountDisplayName } from './applicant-account-display';

describe('Applicant account display name', () => {
  it('uses the organisation name and leaves an absent name empty', () => {
    expect(applicantAccountDisplayName({ organisationName: 'Synthetic Agency' }, true)).toBe('Synthetic Agency');
    expect(applicantAccountDisplayName({}, true)).toBe('');
  });
});
