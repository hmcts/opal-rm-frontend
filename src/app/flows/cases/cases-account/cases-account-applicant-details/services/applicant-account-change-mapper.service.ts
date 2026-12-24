import { inject, Injectable } from '@angular/core';
import { DateService } from '@hmcts/opal-frontend-common/services/date-service';
import type { ApplicantAccountDetails } from '../../../../services/opal-maintenance-service/interfaces/opal-maintenance-applicant-details.interface';
import type { ApplicantAccountHeaderSummary } from '../../../../services/opal-maintenance-service/interfaces/opal-maintenance-applicant-account.interface';
import type { ApplicantAccountPatchRequest } from '../../../../services/opal-maintenance-service/interfaces/opal-maintenance-applicant-patch-request.interface';
import type { IOpalMaintenanceCountryReferenceDataResponse } from '../../../../services/opal-maintenance-service/interfaces/opal-maintenance-country-reference-data-response.interface';
import { assertApplicantEditContext } from '../utils/applicant-edit-context';
import { isPositiveId } from '../../../../services/opal-maintenance-service/utils/opal-maintenance-response-guards';
import type { ICasesAccountFormAlias } from '../../../interfaces/cases-account-form-alias.interface';
import type { ICasesApplicantIndividualFormData } from '../../../components/cases-applicant-individual-form/interfaces/cases-applicant-individual-form-data.interface';
import type { ICasesApplicantOrganisationFormData } from '../../../components/cases-applicant-organisation-form/interfaces/cases-applicant-organisation-form-data.interface';
import type { CasesApplicantBankType } from '../../../types/cases-applicant-bank-type.type';
import type { CasesUnavailableCountry } from '../../../interfaces/cases-unavailable-country.interface';
import type { AccountDetailsRead } from '../../../../services/opal-maintenance-service/interfaces/opal-maintenance-account-read.interface';
import type { ApplicantAccountChangeEntry } from '../types/applicant-account-change-entry.type';
import type { ApplicantAccountChangeForm } from '../types/applicant-account-change-form.type';
import type { ApplicantPrefixedFields } from '../types/applicant-prefixed-fields.type';
import { applicantAccountDisplayName } from '../utils/applicant-account-display';
import { retainApplicantValues } from '../utils/retain-applicant-values';

type Address = NonNullable<ApplicantAccountDetails['address']>;
type Patch = ApplicantAccountPatchRequest['applicantDetails'];

function prefixFields<Kind extends 'individual' | 'organisation', Fields extends object>(
  kind: Kind,
  fields: Fields,
): ApplicantPrefixedFields<Kind, Fields> {
  return Object.fromEntries(
    Object.entries(fields).map(([key, value]) => [`create_casefile_applicant_${kind}_${key}`, value]),
  ) as ApplicantPrefixedFields<Kind, Fields>;
}
function addressFields(address: ApplicantAccountDetails['address']) {
  return {
    address_line_1: address?.lines?.[0] ?? null,
    address_line_2: address?.lines?.[1] ?? null,
    address_line_3: address?.lines?.[2] ?? null,
    address_line_4: address?.lines?.[3] ?? null,
    address_line_5: address?.lines?.[4] ?? null,
    postal_or_zip_code: address?.postcode ?? null,
    country_id: address?.countryId ?? null,
  };
}
function bankFields(bank: ApplicantAccountDetails['bank']) {
  const uk = bank?.type === 'UK bank account' ? bank : null;
  const foreign = bank?.type === 'Non-UK bank account' ? bank : null;
  let type: CasesApplicantBankType | null = null;
  if (bank) type = 'none';
  if (uk) type = 'uk';
  if (foreign) type = 'non-uk';
  return {
    bank_type: type,
    uk_bank_name_on_account: uk?.nameOnAccount ?? null,
    uk_bank_sort_code: uk?.sortCode ?? null,
    uk_bank_account_number: uk?.accountNumber ?? null,
    uk_bank_payment_reference: uk?.paymentReference ?? null,
    non_uk_bank_name_on_account: foreign?.nameOnAccount ?? null,
    non_uk_bank_account_number: foreign?.accountNumber ?? null,
    non_uk_bank_payment_reference: foreign?.paymentReference ?? null,
    non_uk_bank_bic_swift_code: foreign?.bic ?? null,
    non_uk_bank_iban: foreign?.iban ?? null,
    non_uk_bank_name: foreign?.bankName ?? null,
    non_uk_bank_branch_sort_code: foreign?.branchCode ?? null,
  };
}
function commonFields(details: ApplicantAccountDetails) {
  return {
    ...addressFields(details.address),
    ...bankFields(details.bank),
    main_email_address: details.mainEmail ?? null,
    other_email_address: details.otherEmail ?? null,
    main_telephone_number: details.mainTelephone ?? null,
    other_telephone_number: details.otherTelephone ?? null,
  };
}
function thirdPartyFields(thirdParty: ApplicantAccountDetails['thirdParty']) {
  return Object.fromEntries(
    Object.entries(addressFields(thirdParty?.address)).map(([key, value]) => ['third_party_' + key, value]),
  ) as {
    [Key in keyof ReturnType<typeof addressFields> as `third_party_${Key}`]: ReturnType<typeof addressFields>[Key];
  };
}

function unavailableCountry(
  address: ApplicantAccountDetails['address'],
  countries: { value: number }[],
): CasesUnavailableCountry | undefined {
  if (!address || countries.some((country) => country.value === address.countryId)) return undefined;
  return { id: address.countryId!, name: address.country ?? null };
}
function requireCountryReselection(
  form: ApplicantAccountChangeForm,
  unavailable: { main?: CasesUnavailableCountry; thirdParty?: CasesUnavailableCountry },
): void {
  if ('create_casefile_applicant_individual_country_id' in form) {
    if (unavailable.main) form.create_casefile_applicant_individual_country_id = null;
    if (unavailable.thirdParty) form.create_casefile_applicant_individual_third_party_country_id = null;
  } else if (unavailable.main) form.create_casefile_applicant_organisation_country_id = null;
}
function patchAddress(value: (key: string) => unknown, text: (key: string) => string | null, group = ''): Address {
  const id = value(group + 'country_id');
  if (!isPositiveId(id)) throw new Error('Select an authoritative Applicant country');
  const lines = [1, 2, 3, 4, 5].map((n) => text(`${group}address_line_${n}`));
  while (lines.length > 1 && lines.at(-1) === null) lines.pop();
  return { lines: lines.map((line) => line ?? ''), postcode: text(group + 'postal_or_zip_code'), countryId: id };
}

@Injectable()
export class ApplicantAccountChangeMapperService {
  private readonly dates = inject(DateService);
  private writable(details: ApplicantAccountDetails, form: ApplicantAccountChangeForm): Patch {
    const values: Record<string, unknown> = { ...form };
    const prefix = `create_casefile_applicant_${details.kind}_`;
    const value = (key: string) => values[prefix + key];
    const text = (key: string): string | null => {
      const v = value(key);
      return typeof v === 'string' && v.trim() ? v.trim() : null;
    };
    const patch: Patch = {
      name: {},
      mainEmail: text('main_email_address'),
      otherEmail: text('other_email_address'),
      mainTelephone: text('main_telephone_number'),
      otherTelephone: text('other_telephone_number'),
    };
    if (details.kind === 'individual') {
      if (!('create_casefile_applicant_individual_aliases' in form)) throw new Error('Invalid Applicant form kind');
      Object.assign(patch, this.individualFields(details, form, text, value));
    } else {
      patch.name = { organisationName: text('name') };
      patch.foreignAuthorityReference = text('foreign_authority_reference');
    }
    patch.address = patchAddress(value, text);
    if (details.bank) patch.bank = this.bank(value('bank_type'), text);
    return patch;
  }
  private individualFields(
    details: ApplicantAccountDetails,
    form: ICasesApplicantIndividualFormData,
    text: (key: string) => string | null,
    value: (key: string) => unknown,
  ): Patch {
    const fields: Patch = { name: {} };
    fields.name = { title: text('title'), forenames: text('first_names'), surname: text('last_name') };
    fields.dateOfBirth = text('date_of_birth')
      ? this.dates.getFromFormatToFormat(text('date_of_birth')!, 'dd/MM/yyyy', 'yyyy-MM-dd')
      : null;
    fields.aliases = this.aliases(details, form);
    fields.thirdParty = value('send_correspondence_to_third_party')
      ? {
          name: text('third_party_name_or_organisation')!,
          relationship: text('third_party_relationship'),
          reference: text('third_party_reference'),
          address: patchAddress(value, text, 'third_party_'),
        }
      : null;
    if (typeof details.restricted === 'boolean' || value('restricted_information') === true) {
      fields.restricted = value('restricted_information') === true;
      fields.restrictionReason = fields.restricted ? text('restricted_information_reason') : null;
    }
    return fields;
  }
  private aliases(
    details: ApplicantAccountDetails,
    form: ICasesApplicantIndividualFormData,
  ): NonNullable<Patch['aliases']> {
    const rows: ICasesAccountFormAlias[] = form.create_casefile_applicant_individual_add_aliases
      ? form.create_casefile_applicant_individual_aliases
      : [];
    if (rows.length > 5) throw new Error('Too many Applicant aliases');
    const occupied = new Set(rows.filter((row) => row.aliasId !== undefined).map((row) => row.sequence));
    const available = [1, 2, 3, 4, 5].filter((n) => !occupied.has(n));
    const seen = new Set<number>();
    return rows.map((row) => {
      let sequence: number;
      if (row.aliasId === undefined) sequence = available.shift()!;
      else {
        const original = details.aliases?.find(
          (alias) => alias.aliasId === row.aliasId && alias.sequence === row.sequence,
        );
        if (seen.has(row.aliasId) || !original) throw new Error('Invalid retained alias');
        seen.add(row.aliasId);
        sequence = original.sequence;
      }
      return {
        ...(row.aliasId === undefined ? {} : { aliasId: row.aliasId }),
        sequence,
        forenames: row.firstNames.trim() || null,
        surname: row.lastName.trim(),
      };
    });
  }
  private bank(type: unknown, text: (key: string) => string | null): NonNullable<Patch['bank']> {
    const bank: NonNullable<Patch['bank']> = {
      type: 'None or not applicable',
      nameOnAccount: null,
      sortCode: null,
      accountNumber: null,
      paymentReference: null,
      bic: null,
      iban: null,
      bankName: null,
      branchCode: null,
    };
    if (type === 'uk')
      return {
        ...bank,
        type: 'UK bank account',
        nameOnAccount: text('uk_bank_name_on_account'),
        sortCode: text('uk_bank_sort_code')?.replaceAll('-', '') ?? null,
        accountNumber: text('uk_bank_account_number'),
        paymentReference: text('uk_bank_payment_reference'),
      };
    if (type === 'non-uk')
      return {
        ...bank,
        type: 'Non-UK bank account',
        nameOnAccount: text('non_uk_bank_name_on_account'),
        accountNumber: text('non_uk_bank_account_number'),
        paymentReference: text('non_uk_bank_payment_reference'),
        bic: text('non_uk_bank_bic_swift_code'),
        iban: text('non_uk_bank_iban'),
        bankName: text('non_uk_bank_name'),
        branchCode: text('non_uk_bank_branch_sort_code'),
      };
    if (type !== 'none') throw new Error('Select a bank type');
    return bank;
  }
  public individualForm(details: ApplicantAccountDetails): ICasesApplicantIndividualFormData {
    const aliases = [...(details.aliases ?? [])]
      .sort((a, b) => a.sequence - b.sequence)
      .map((alias) => ({
        firstNames: alias.forenames ?? '',
        lastName: alias.surname,
        aliasId: alias.aliasId,
        sequence: alias.sequence,
      }));
    return prefixFields('individual', {
      ...commonFields(details),
      title: details.name.title ?? null,
      first_names: details.name.forenames ?? null,
      last_name: details.name.surname!,
      add_aliases: aliases.length > 0,
      aliases,
      date_of_birth: details.dateOfBirth
        ? this.dates.getFromFormatToFormat(details.dateOfBirth, 'yyyy-MM-dd', 'dd/MM/yyyy')
        : null,
      send_correspondence_to_third_party: !!details.thirdParty,
      ...thirdPartyFields(details.thirdParty),
      third_party_name_or_organisation: details.thirdParty?.name ?? null,
      third_party_relationship: details.thirdParty?.relationship ?? null,
      third_party_reference: details.thirdParty?.reference ?? null,
      restricted_information: details.restricted === true,
      restricted_information_reason: details.restrictionReason ?? null,
    });
  }
  public organisationForm(details: ApplicantAccountDetails): ICasesApplicantOrganisationFormData {
    return prefixFields('organisation', {
      ...commonFields(details),
      name: details.name.organisationName ?? null,
      foreign_authority_reference: details.foreignAuthorityReference ?? null,
    });
  }
  public toEntry(
    header: ApplicantAccountHeaderSummary,
    details: AccountDetailsRead<ApplicantAccountDetails>,
    reference: IOpalMaintenanceCountryReferenceDataResponse,
  ): Omit<ApplicantAccountChangeEntry, 'key'> & { form: ApplicantAccountChangeForm } {
    assertApplicantEditContext(header, details);
    const body = details.body;
    const countries = reference.refData
      .filter((country) => country.active)
      .map((country) => ({ name: country.country_name, value: country.country_id }));
    if (!countries.length) throw new Error('No authoritative countries');
    const unavailableCountries = {
      main: unavailableCountry(body.address, countries),
      thirdParty: body.kind === 'individual' ? unavailableCountry(body.thirdParty?.address, countries) : undefined,
    };
    const form = body.kind === 'individual' ? this.individualForm(body) : this.organisationForm(body);
    requireCountryReselection(form, unavailableCountries);
    return {
      kind: body.kind,
      header,
      details,
      form,
      countries,
      countryOptions: [{ name: 'Select', value: '' }, ...countries],
      context: {
        kind: 'account',
        caption: `${header.accountNumber} – ${applicantAccountDisplayName(header.name, body.kind === 'organisation')}`,
        age: body.age ?? null,
        bankingVisible: !!body.bank,
        unavailableCountries,
      },
    };
  }
  public toRequest(details: ApplicantAccountDetails, form: ApplicantAccountChangeForm): ApplicantAccountPatchRequest {
    const baselineForm = details.kind === 'individual' ? this.individualForm(details) : this.organisationForm(details);
    const before = this.writable(details, baselineForm);
    const after = this.writable(details, form);
    const result = retainApplicantValues(details, before, after);
    if (after.aliases)
      result.aliases = after.aliases.map((alias) =>
        retainApplicantValues(
          details.aliases?.find((old) => old.aliasId === alias.aliasId),
          before.aliases?.find((old) => old.aliasId === alias.aliasId),
          alias,
        ),
      );
    if (result.bank && after.bank) {
      if (details.bank?.type !== after.bank.type) result.bank = after.bank;
      if (after.bank.type === 'UK bank account') result.bank.sortCode = after.bank.sortCode;
    }
    return { applicantDetails: result };
  }
}
