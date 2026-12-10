import type { ApplicantAccountIdentity } from '../interfaces/opal-maintenance-applicant-identity.interface';

export function matchesApplicantAccountIdentity(
  actual: ApplicantAccountIdentity,
  expected: ApplicantAccountIdentity,
): boolean {
  return (
    actual.applicantAccountId === expected.applicantAccountId &&
    actual.respondentAccountId === expected.respondentAccountId &&
    actual.applicantAccountPartyId === expected.applicantAccountPartyId &&
    actual.partyId === expected.partyId
  );
}
