import type { RespondentAccountParty } from './opal-maintenance-respondent-account.interface';

/** Mock-backed complete replacement; omission/null encoding awaits the provider schema. */
export type RespondentPartyReplaceRequest = Omit<
  RespondentAccountParty,
  'respondentAccountId' | 'respondentAccountPartyId' | 'version' | 'age' | 'aliases'
> & {
  aliases: { aliasId?: number; sequence: number; forenames: string; surname: string }[];
};
