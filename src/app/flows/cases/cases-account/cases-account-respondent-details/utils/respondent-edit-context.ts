import type {
  RespondentAccountHeaderSummary,
  RespondentAccountParty,
  RespondentAccountRead,
} from '../../../../services/opal-maintenance-service/interfaces/opal-maintenance-respondent-account.interface';

/** Read-only legacy responses remain valid; editing requires authoritative writable identities. */
export function assertRespondentEditContext(
  header: RespondentAccountHeaderSummary,
  party: RespondentAccountRead<RespondentAccountParty>,
): void {
  const body = party.body;
  if (
    header.respondentAccountId !== body.respondentAccountId ||
    header.respondentAccountPartyId !== body.respondentAccountPartyId ||
    header.partyId !== body.partyId ||
    !party.etag?.trim()
  )
    throw new Error('Invalid respondent edit identity or version');

  for (const address of [body.address, body.thirdParty?.address, body.employment?.address]) {
    if (
      address &&
      (!address.lines[0]?.trim() || !Number.isSafeInteger(address.countryId) || Number(address.countryId) < 1)
    ) {
      throw new Error('Missing writable respondent country or address');
    }
  }
  if (!body.address || (body.thirdParty && !body.thirdParty.address) || (body.employment && !body.employment.address)) {
    throw new Error('Missing writable respondent address');
  }
  const aliases = body.aliases ?? [];
  if (
    aliases.length > 5 ||
    new Set(aliases.map((alias) => alias.aliasId)).size !== aliases.length ||
    new Set(aliases.map((alias) => alias.sequence)).size !== aliases.length
  ) {
    throw new Error('Invalid respondent alias identities');
  }
}
