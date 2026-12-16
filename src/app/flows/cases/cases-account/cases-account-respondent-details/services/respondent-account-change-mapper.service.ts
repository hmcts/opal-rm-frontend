import type { RespondentAccountHeaderSummary } from '../../../services/opal-maintenance-service/interfaces/opal-maintenance-respondent-account.interface';
import type { AccountDetailsRead } from '../../services/account-details-read.service';
import type { IOpalMaintenanceCountryReferenceDataResponse } from '../../../services/opal-maintenance-service/interfaces/opal-maintenance-country-reference-data-response.interface';
import { assertRespondentEditContext } from '../../../services/opal-maintenance-service/utils/opal-maintenance-respondent-edit-context';
import { accountDisplayName } from '../utils/respondent-account-display';
import type { RespondentAccountChangeEntry } from '../interfaces/respondent-account-change-entry.interface';
import { inject, Injectable } from '@angular/core';
import type { ICasesCreateCasefilePartyAddress } from '../../../cases-create-casefile/interfaces/cases-create-casefile-party-address.interface';
import type { ICasesCreateCasefileRespondentDetails } from '../../../cases-create-casefile/interfaces/cases-create-casefile-respondent-details.interface';
import type { ICasesRespondentDetailsFormData } from '../../../components/cases-respondent-details-form/interfaces/cases-respondent-details-form-data.interface';
import { CasesCreateCasefileRespondentDetailsMapperService } from '../../../cases-create-casefile/cases-create-casefile-respondent-details/services/cases-create-casefile-respondent-details-mapper.service';
import type { RespondentAccountParty } from '../../../services/opal-maintenance-service/interfaces/opal-maintenance-respondent-account.interface';
import type { RespondentPartyReplaceRequest } from '../../../services/opal-maintenance-service/interfaces/opal-maintenance-respondent-party-replace-request.interface';
import { retainRespondentValues } from '../utils/retain-respondent-values';

type PartyAddress = NonNullable<RespondentAccountParty['address']>;

function toAddress(address: PartyAddress): ICasesCreateCasefilePartyAddress {
  if (!address.countryId || !address.lines[0]) throw new Error('Missing writable respondent address');
  const [addressLine1, addressLine2 = null, addressLine3 = null, addressLine4 = null, addressLine5 = null] =
    address.lines;
  return {
    addressLine1,
    addressLine2,
    addressLine3,
    addressLine4,
    addressLine5,
    postalOrZipCode: address.postcode ?? null,
    countryId: address.countryId,
  };
}

function fromAddress(address: ICasesCreateCasefilePartyAddress): PartyAddress {
  const lines = [
    address.addressLine1,
    address.addressLine2,
    address.addressLine3,
    address.addressLine4,
    address.addressLine5,
  ];
  while (lines.at(-1) == null) lines.pop();
  return { lines: lines.map((line) => line ?? ''), postcode: address.postalOrZipCode, countryId: address.countryId };
}

@Injectable()
export class RespondentAccountChangeMapperService {
  private readonly creation = inject(CasesCreateCasefileRespondentDetailsMapperService);

  private writable(form: ICasesRespondentDetailsFormData, partyId: number): RespondentPartyReplaceRequest {
    const saved = this.creation.toRespondentDetails(form);
    const metadata = form.create_casefile_respondent_details_aliases;
    const occupied = new Set(metadata.filter((alias) => alias.aliasId !== undefined).map((alias) => alias.sequence));
    const aliases = saved.aliases.map((alias, index) => {
      const identity = metadata[index];
      let sequence = identity.sequence;
      if (identity.aliasId === undefined) {
        sequence = [1, 2, 3, 4, 5].find((value) => !occupied.has(value));
        occupied.add(sequence);
      }
      if (!sequence) throw new Error('Missing alias sequence');
      return { aliasId: identity.aliasId, sequence, forenames: alias.firstNames, surname: alias.lastName };
    });
    return {
      partyId,
      name: { title: saved.title, forenames: saved.firstNames, surname: saved.lastName },
      aliases,
      dateOfBirth: saved.dateOfBirth,
      nationalInsuranceNumber: saved.nationalInsuranceNumber,
      otherPersonalInformation: saved.otherPersonalInformation,
      mainEmail: saved.contactDetails.mainEmailAddress,
      otherEmail: saved.contactDetails.otherEmailAddress,
      mainTelephone: saved.contactDetails.mainTelephoneNumber,
      otherTelephone: saved.contactDetails.otherTelephoneNumber,
      address: fromAddress(saved.contactDetails.address),
      thirdParty: saved.thirdParty
        ? {
            name: saved.thirdParty.nameOrOrganisation,
            relationship: saved.thirdParty.relationship,
            reference: saved.thirdParty.reference,
            address: fromAddress(saved.thirdParty.address),
          }
        : null,
      employment: saved.employer
        ? {
            name: saved.employer.employerName,
            reference: saved.employer.employeeReference,
            email: saved.employer.emailAddress,
            telephone: saved.employer.telephoneNumber,
            address: fromAddress(saved.employer.address),
          }
        : null,
      restricted: saved.restrictedInformation.restricted,
      restrictionReason: saved.restrictedInformation.reason,
    };
  }

  public toEntry(
    header: RespondentAccountHeaderSummary,
    party: AccountDetailsRead<RespondentAccountParty>,
    countries: IOpalMaintenanceCountryReferenceDataResponse,
  ): Omit<RespondentAccountChangeEntry, 'key'> {
    assertRespondentEditContext(header, party);
    const choices = countries.refData
      .filter((country) => country.active)
      .map((country) => ({ name: country.country_name, value: country.country_id }));
    if (!choices.length) throw new Error('No authoritative countries');
    const form = this.toFormData(party.body);
    for (const key of [
      'create_casefile_respondent_details_country_id',
      'create_casefile_respondent_details_third_party_country_id',
      'create_casefile_respondent_details_employer_country_id',
    ] as const) {
      const id = form[key];
      if (id !== null && !choices.some((choice) => choice.value === id)) throw new Error('Unknown respondent country');
    }
    return {
      header,
      party,
      form,
      context: {
        kind: 'account',
        caption: `${header.accountNumber} – ${accountDisplayName(header.name)}`,
        age: party.body.age ?? null,
      },
      countries: choices,
      countryOptions: [{ name: 'Select', value: '' }, ...choices],
    };
  }

  public toFormData(party: RespondentAccountParty): ICasesRespondentDetailsFormData {
    if (!party.address) throw new Error('Missing writable respondent address');
    const aliases = [...(party.aliases ?? [])].sort((left, right) => left.sequence - right.sequence);
    const saved: ICasesCreateCasefileRespondentDetails = {
      title: party.name.title ?? null,
      firstNames: party.name.forenames,
      lastName: party.name.surname,
      aliases: aliases.map((alias) => ({ firstNames: alias.forenames ?? '', lastName: alias.surname })),
      dateOfBirth: party.dateOfBirth ?? null,
      nationalInsuranceNumber: party.nationalInsuranceNumber ?? null,
      otherPersonalInformation: party.otherPersonalInformation ?? null,
      contactDetails: {
        mainEmailAddress: party.mainEmail ?? null,
        otherEmailAddress: party.otherEmail ?? null,
        mainTelephoneNumber: party.mainTelephone ?? null,
        otherTelephoneNumber: party.otherTelephone ?? null,
        address: toAddress(party.address),
      },
      thirdParty: party.thirdParty?.address
        ? {
            nameOrOrganisation: party.thirdParty.name,
            relationship: party.thirdParty.relationship ?? '',
            reference: party.thirdParty.reference ?? null,
            address: toAddress(party.thirdParty.address),
          }
        : null,
      employer: party.employment?.address
        ? {
            employerName: party.employment.name,
            employeeReference: party.employment.reference ?? null,
            emailAddress: party.employment.email ?? null,
            telephoneNumber: party.employment.telephone ?? null,
            address: toAddress(party.employment.address),
          }
        : null,
      restrictedInformation: { restricted: party.restricted, reason: party.restrictionReason ?? null },
    };
    const form = this.creation.toFormData(saved);
    form.create_casefile_respondent_details_aliases = form.create_casefile_respondent_details_aliases.map(
      (alias, index) => ({
        ...alias,
        aliasId: aliases[index].aliasId,
        sequence: aliases[index].sequence,
      }),
    );
    // A complete replacement needs a writable baseline, including active conditional groups.
    this.creation.toRespondentDetails(form);
    return form;
  }

  public toRequest(
    party: RespondentAccountParty,
    form: ICasesRespondentDetailsFormData,
  ): RespondentPartyReplaceRequest {
    const baseline = this.writable(this.toFormData(party), party.partyId);
    const updated = this.writable(form, party.partyId);
    const preserved = retainRespondentValues(party, baseline, updated) as RespondentPartyReplaceRequest;
    // Alias rows carry their own identity; an index is never an association to an existing record.
    preserved.aliases = updated.aliases.map((alias) => {
      const original = party.aliases?.find((value) => value.aliasId === alias.aliasId);
      const before = baseline.aliases.find((value) => value.aliasId === alias.aliasId);
      return retainRespondentValues(original, before, alias) as typeof alias;
    });
    return preserved;
  }
}
