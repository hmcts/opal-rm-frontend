import type { MinorCreditorAccountHeaderSummary } from '../interfaces/opal-maintenance-minor-creditor-account.interface';
import type { MinorCreditorAccountIdentity } from '../interfaces/opal-maintenance-minor-creditor-identity.interface';

export function matchesMinorCreditorAccountIdentity(
  actual: Pick<MinorCreditorAccountHeaderSummary, 'creditorAccountId' | 'partyId'>,
  expected: MinorCreditorAccountIdentity,
): boolean {
  return actual.creditorAccountId === expected.creditorAccountId && actual.partyId === expected.partyId;
}
