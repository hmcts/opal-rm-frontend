import type { ApplicantAccountHeaderSummary } from '../../../../services/opal-maintenance-service/interfaces/opal-maintenance-applicant-account.interface';
import type { ApplicantAccountDetails } from '../../../../services/opal-maintenance-service/interfaces/opal-maintenance-applicant-details.interface';
import type { AccountDetailsRead } from '../../../../services/opal-maintenance-service/interfaces/opal-maintenance-account-read.interface';
import { matchesApplicantAccountIdentity } from '../../../../services/opal-maintenance-service/utils/opal-maintenance-applicant-identity';
import { isPositiveId } from '../../../../services/opal-maintenance-service/utils/opal-maintenance-response-guards';
export function assertApplicantEditContext(
  header: ApplicantAccountHeaderSummary,
  details: AccountDetailsRead<ApplicantAccountDetails>,
): void {
  const body = details.body;
  if (!matchesApplicantAccountIdentity(body, header) || body.kind !== header.kind || !details.etag?.trim())
    throw new Error('Invalid Applicant edit identity or version');
  if (!body.address || (body.kind === 'individual' && body.thirdParty && !body.thirdParty.address))
    throw new Error('Missing Applicant edit address');
  const addresses = [body.address];
  if (body.kind === 'individual' && body.thirdParty?.address) addresses.push(body.thirdParty.address);
  for (const address of addresses) {
    if (!address.lines?.[0]?.trim() || !isPositiveId(address.countryId))
      throw new Error('Missing writable Applicant address or country');
  }
  if (body.kind !== 'individual') return;
  const aliases = body.aliases ?? [];
  if (
    aliases.length > 5 ||
    aliases.some((alias) => !isPositiveId(alias.aliasId) || !isPositiveId(alias.sequence) || alias.sequence > 5) ||
    new Set(aliases.map((alias) => alias.aliasId)).size !== aliases.length ||
    new Set(aliases.map((alias) => alias.sequence)).size !== aliases.length
  )
    throw new Error('Invalid Applicant alias identities');
}
