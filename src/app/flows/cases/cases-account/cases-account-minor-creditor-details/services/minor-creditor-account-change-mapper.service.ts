import { Injectable } from '@angular/core';
import { CASES_MINOR_CREDITOR_FIELD_NAMES as F } from '../../../components/cases-minor-creditor-details-form/constants/cases-minor-creditor-field-names.constant';
import { EMPTY_MINOR_CREDITOR_FORM } from '../../../components/cases-minor-creditor-details-form/constants/cases-minor-creditor-empty-form.constant';
import type { ICasesMinorCreditorFormData as Fields } from '../../../components/cases-minor-creditor-details-form/interfaces/cases-minor-creditor-form-data.interface';
import type { MinorCreditorAccountHeaderSummary } from '../../../../services/opal-maintenance-service/interfaces/opal-maintenance-minor-creditor-account.interface';
import type { MinorCreditorAccountDetails } from '../../../../services/opal-maintenance-service/interfaces/opal-maintenance-minor-creditor-details.interface';
import type {
  MinorCreditorAccountPatchRequest,
  MinorCreditorBankAmendment,
} from '../../../../services/opal-maintenance-service/interfaces/opal-maintenance-minor-creditor-patch.interface';
import type { IOpalMaintenanceCountryReferenceDataResponse } from '../../../../services/opal-maintenance-service/interfaces/opal-maintenance-country-reference-data-response.interface';
import { matchesMinorCreditorAccountIdentity } from '../../../../services/opal-maintenance-service/utils/opal-maintenance-minor-creditor-identity';
import {
  isPositiveId,
  isNonBlankString,
} from '../../../../services/opal-maintenance-service/utils/opal-maintenance-response-guards';
import type { AccountDetailsRead } from '../../../../services/opal-maintenance-service/interfaces/opal-maintenance-account-read.interface';
import type { MinorCreditorAccountChangeEntry } from '../types/minor-creditor-account-change-entry.type';
import { minorCreditorAccountDisplayName } from '../utils/minor-creditor-account-display';

type Entry = Omit<MinorCreditorAccountChangeEntry, 'key'>;
type Banking = Entry['context']['banking'];
type Group = MinorCreditorAccountPatchRequest['minor_creditor_details'];

function prepareBank(bank: MinorCreditorAccountDetails['bank'], allowBankSetup: boolean, form: Fields): Banking {
  const { type, details } = bank;
  if (type === 'None or not applicable') {
    if (details) throw new Error('Unexpected bank details for None');
    if (!allowBankSetup) return { access: 'none', label: type };
    form[F.bankType] = 'none';
  } else {
    if (type !== 'UK bank account' && type !== 'Non-UK bank account') throw new Error('Invalid bank type');
    if (!details) return { access: 'withheld', label: type };
    if (type === 'UK bank account') {
      form[F.bankType] = 'uk';
      form[F.ukNameOnAccount] = details.nameOnAccount ?? null;
      form[F.ukSortCode] = details.sortCode ?? null;
      form[F.ukAccountNumber] = details.accountNumber ?? null;
      form[F.ukPaymentReference] = details.paymentReference ?? null;
    } else {
      form[F.bankType] = 'non-uk';
      form[F.nonUkNameOnAccount] = details.nameOnAccount ?? null;
      form[F.nonUkAccountNumber] = details.accountNumber ?? null;
      form[F.nonUkPaymentReference] = details.paymentReference ?? null;
      form[F.nonUkBicSwiftCode] = details.bic ?? null;
      form[F.nonUkIban] = details.iban ?? null;
      form[F.nonUkBankName] = details.bankName ?? null;
      form[F.nonUkBranchSortCode] = details.branchCode ?? null;
    }
  }
  return { access: 'editable', originalNonUkNumber: form[F.nonUkAccountNumber] };
}

function identity(form: Fields, body: MinorCreditorAccountDetails): void {
  form[F.creditorType] = body.kind;
  if (body.kind === 'individual') {
    form[F.title] = body.name.title ?? null;
    form[F.firstNames] = body.name.forenames ?? null;
    form[F.lastName] = body.name.surname;
  } else form[F.organisationName] = body.name.organisationName;
}

function required(value: string | null): string {
  if (!isNonBlankString(value)) throw new Error('Missing required Minor creditor detail');
  return value;
}

function party(form: Fields): Group['party_details'] {
  switch (form[F.creditorType]) {
    case 'individual':
      return {
        organisation: false,
        individual_details: {
          title: form[F.title],
          forenames: required(form[F.firstNames]),
          surname: required(form[F.lastName]),
        },
        organisation_details: null,
      };
    case 'organisation':
      return {
        organisation: true,
        individual_details: null,
        organisation_details: { organisation_name: required(form[F.organisationName]) },
      };
    default:
      throw new Error('Select minor creditor type');
  }
}

function bankGroup(banking: Banking, form: Fields): MinorCreditorBankAmendment | undefined {
  if (banking.access === 'withheld') return undefined;
  const type = banking.access === 'none' ? 'none' : form[F.bankType];
  switch (type) {
    case 'none':
      return { bank_account_type: 'None or not applicable', uk_bank_details: null, non_uk_bank_details: null };
    case 'uk':
      return {
        bank_account_type: 'UK Bank',
        non_uk_bank_details: null,
        uk_bank_details: {
          account_name: required(form[F.ukNameOnAccount]),
          sort_code: required(form[F.ukSortCode]).trim().replaceAll('-', ''),
          account_number: required(form[F.ukAccountNumber]),
          payment_reference: required(form[F.ukPaymentReference]),
        },
      };
    case 'non-uk':
      return {
        bank_account_type: 'Non-UK Bank',
        uk_bank_details: null,
        non_uk_bank_details: {
          account_name: required(form[F.nonUkNameOnAccount]),
          payment_reference: required(form[F.nonUkPaymentReference]),
          account_number: form[F.nonUkAccountNumber],
          bic_or_swift_code: form[F.nonUkBicSwiftCode],
          iban: form[F.nonUkIban],
          bank_name: form[F.nonUkBankName],
          branch_code_or_sort_code: form[F.nonUkBranchSortCode],
        },
      };
    default:
      throw new Error('Select an option');
  }
}

@Injectable()
export class MinorCreditorAccountChangeMapperService {
  public toEntry(
    header: MinorCreditorAccountHeaderSummary,
    details: AccountDetailsRead<MinorCreditorAccountDetails>,
    reference: IOpalMaintenanceCountryReferenceDataResponse,
    allowBankSetup: boolean,
  ): Entry {
    const { body, etag } = details;
    if (
      !isPositiveId(body.partyId) ||
      !matchesMinorCreditorAccountIdentity(header, body) ||
      header.kind !== body.kind ||
      !isNonBlankString(etag)
    )
      throw new Error('Invalid Minor creditor edit context');
    const address = body.address;
    if (!isPositiveId(address?.countryId) || !isNonBlankString(address.lines?.[0]))
      throw new Error('Invalid Minor creditor address');
    const countries = reference.refData
      .filter((country) => country.active && isPositiveId(country.country_id) && isNonBlankString(country.country_name))
      .sort(
        (a, b) =>
          Number(b.country_name === 'United Kingdom') - Number(a.country_name === 'United Kingdom') ||
          a.country_name.localeCompare(b.country_name, 'en'),
      )
      .map((country) => ({ name: country.country_name, value: country.country_id }));
    if (!countries.length) throw new Error('No authoritative countries');
    const available = countries.some((item) => item.value === address.countryId);
    const form: Fields = {
      ...EMPTY_MINOR_CREDITOR_FORM,
      [F.addressLine1]: address.lines[0],
      [F.addressLine2]: address.lines[1] ?? null,
      [F.addressLine3]: address.lines[2] ?? null,
      [F.addressLine4]: address.lines[3] ?? null,
      [F.addressLine5]: address.lines[4] ?? null,
      [F.postalOrZipCode]: address.postcode ?? null,
      [F.countryId]: available ? address.countryId : null,
    };
    identity(form, body);
    return {
      header,
      partyId: body.partyId,
      etag,
      form,
      countries,
      context: {
        caption: header.accountNumber + ' – ' + minorCreditorAccountDisplayName(header),
        unavailableCountry: available ? undefined : { id: address.countryId, name: address.country ?? null },
        banking: prepareBank(body.bank, allowBankSetup, form),
      },
    };
  }

  public toRequest(entry: Entry, input: Fields): MinorCreditorAccountPatchRequest {
    const country = entry.countries.find((item) => String(item.value) === String(input[F.countryId]));
    if (!country) throw new Error('Select a country');
    const form = { ...input };
    for (const key of Object.values(F)) {
      const value = input[key];
      if (typeof value === 'string') {
        const clean = value === entry.form[key] && value.trim() ? value : value.trim() || null;
        Object.assign(form, { [key]: clean });
      }
    }
    const banking = bankGroup(entry.context.banking, form);
    return {
      minor_creditor_details: {
        party_id: String(entry.partyId),
        party_details: party(form),
        address_details: {
          address_line_1: required(form[F.addressLine1]),
          address_line_2: form[F.addressLine2],
          address_line_3: form[F.addressLine3],
          address_line_4: form[F.addressLine4],
          address_line_5: form[F.addressLine5],
          postcode: form[F.postalOrZipCode],
          country_id: String(country.value),
        },
        ...(banking && { bank_account_details: banking }),
      },
    };
  }
}
