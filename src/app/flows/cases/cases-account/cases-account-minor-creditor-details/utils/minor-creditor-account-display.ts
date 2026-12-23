import type { MinorCreditorParty } from '../../../../services/opal-maintenance-service/interfaces/opal-maintenance-minor-creditor-account.interface';

export function minorCreditorAccountDisplayName(party: MinorCreditorParty): string {
  if (party.kind === 'organisation') return party.name.organisationName;
  const { title, forenames, surname } = party.name;
  return [title, forenames, surname.toUpperCase()].filter(Boolean).join(' ');
}
