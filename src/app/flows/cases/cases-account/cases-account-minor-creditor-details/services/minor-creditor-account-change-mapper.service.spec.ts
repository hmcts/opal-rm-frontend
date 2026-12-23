import { describe, expect, it } from 'vitest';
import { CASES_MINOR_CREDITOR_FIELD_NAMES as F } from '../../../components/cases-minor-creditor-details-form/constants/cases-minor-creditor-field-names.constant';
import { MINOR_CREDITOR_ACCOUNT_HEADER_MOCK as header } from '../../../../services/opal-maintenance-service/mocks/opal-maintenance-minor-creditor-account.mock';
import { MINOR_CREDITOR_ACCOUNT_BANK_STATES_MOCK as bank } from '../../../../services/opal-maintenance-service/mocks/opal-maintenance-minor-creditor-bank.mock';
import { MINOR_CREDITOR_ACCOUNT_DETAILS_MOCK as details } from '../../../../services/opal-maintenance-service/mocks/opal-maintenance-minor-creditor-details.mock';
import { APPLICANT_EDIT_COUNTRIES_MOCK as countries } from '../../../../services/opal-maintenance-service/mocks/opal-maintenance-applicant-edit-countries.mock';
import type { MinorCreditorAccountDetails } from '../../../../services/opal-maintenance-service/interfaces/opal-maintenance-minor-creditor-details.interface';
import { MinorCreditorAccountChangeMapperService } from './minor-creditor-account-change-mapper.service';

describe('Minor Creditor change mapping', () => {
  const mapper = new MinorCreditorAccountChangeMapperService();
  const source = { ...details, address: { lines: ['Test line one', '', 'Test line three'], countryId: 826 } };
  const org = { kind: 'organisation', name: { organisationName: 'Test organisation' } } as const;
  const open = (body: MinorCreditorAccountDetails, allowBankSetup = false, etag = '"7"') =>
    mapper.toEntry(
      body.kind === 'individual' ? header : { ...header, ...org },
      { body, etag },
      countries,
      allowBankSetup,
    );
  const none = { bank_account_type: 'None or not applicable', uk_bank_details: null, non_uk_bank_details: null };
  const uk = {
    bank_account_type: 'UK Bank',
    uk_bank_details: {
      account_name: 'Synthetic payee',
      sort_code: '001122',
      account_number: '00001234',
      payment_reference: 'Synthetic payment',
    },
    non_uk_bank_details: null,
  };
  const address = {
    address_line_1: 'Test line one',
    address_line_2: null,
    address_line_3: 'Test line three',
    address_line_4: null,
    address_line_5: null,
    postcode: null,
    country_id: '826',
  };
  const nonUk = {
    type: 'Non-UK bank account',
    details: { nameOnAccount: 'Test', paymentReference: 'Test payment', accountNumber: 'ACC-123' },
  } as const;

  it('sends unchanged long names verbatim on an address-only edit', () => {
    const individual = { forenames: 'A'.repeat(45), surname: 'B'.repeat(45) + ' ' };
    const organisationName = 'C'.repeat(60);
    const updateAddress = (body: MinorCreditorAccountDetails) => {
      const entry = open(body);
      const changed = { ...entry.form, [F.addressLine1]: 'Updated' };
      return mapper.toRequest(entry, changed).minor_creditor_details.party_details;
    };

    expect(updateAddress({ ...source, kind: 'individual', name: individual }).individual_details).toMatchObject(
      individual,
    );
    expect(updateAddress({ ...source, ...org, name: { organisationName } }).organisation_details).toEqual({
      organisation_name: organisationName,
    });
  });

  it('uses returned banking without a local grant and only the active identity in one complete amendment', () => {
    const entry = open(source);
    expect(entry.context.banking.access).toBe('editable');
    expect(entry.context.caption).toContain(header.accountNumber);
    expect(entry.etag).toBe('"7"');
    const fields = { ...entry.form, [F.ukSortCode]: '00-11-22', [F.countryId]: '826' };
    expect(mapper.toRequest(entry, fields)).toEqual({
      minor_creditor_details: {
        party_id: String(details.partyId),
        party_details: {
          organisation: false,
          individual_details: { title: 'Ms', forenames: 'Synthetic', surname: 'Example' },
          organisation_details: null,
        },
        address_details: address,
        bank_account_details: uk,
      },
    });
    expect(
      mapper.toRequest(entry, {
        ...fields,
        [F.creditorType]: 'organisation',
        [F.organisationName]: '  New  ',
        [F.bankType]: 'none',
      }),
    ).toEqual({
      minor_creditor_details: {
        party_id: String(details.partyId),
        party_details: {
          organisation: true,
          individual_details: null,
          organisation_details: { organisation_name: 'New' },
        },
        address_details: address,
        bank_account_details: none,
      },
    });
  });

  it.each([bank.withheldUk, bank.withheldNonUk])(
    'never converts withheld $type to None despite permission, stale controls or a previous entry',
    (withheld) => {
      const previous = open({ ...source, bank: bank.none });
      const entry = open({ ...source, bank: withheld }, true);
      expect(entry.context.banking).toEqual({ access: 'withheld', label: withheld.type });
      expect(entry.form[F.bankType]).toBeNull();
      const patch = mapper.toRequest(entry, { ...previous.form, [F.bankType]: 'none', [F.addressLine1]: 'New' });
      expect(patch.minor_creditor_details).not.toHaveProperty('bank_account_details');
      expect(patch.minor_creditor_details.address_details.address_line_1).toBe('New');
    },
  );

  it('sends unchanged explicit None even with injected UK fields when read-only and allows adding banking only with the grant', () => {
    const original = { ...source, bank: bank.none };
    const locked = open(original);
    const allowed = open(original, true);
    expect(locked.context.banking.access).toBe('none');
    expect(allowed.form[F.bankType]).toBe('none');
    const ukForm = open(source).form;
    expect(mapper.toRequest(locked, ukForm).minor_creditor_details.bank_account_details).toEqual(none);
    expect(mapper.toRequest(allowed, ukForm).minor_creditor_details.bank_account_details).toEqual(uk);
  });

  it.each([source, { ...source, ...org }])(
    'preserves a $kind legacy number exactly on unrelated edits and supports clearing it',
    (party) => {
      const entry = open({ ...party, bank: nonUk });
      const patch = mapper.toRequest(entry, { ...entry.form, [F.postalOrZipCode]: 'X1' });
      expect(patch.minor_creditor_details.bank_account_details).toEqual({
        bank_account_type: 'Non-UK Bank',
        uk_bank_details: null,
        non_uk_bank_details: {
          account_name: 'Test',
          payment_reference: 'Test payment',
          account_number: 'ACC-123',
          iban: null,
          bic_or_swift_code: null,
          bank_name: null,
          branch_code_or_sort_code: null,
        },
      });
      expect(
        mapper.toRequest(entry, { ...entry.form, [F.nonUkAccountNumber]: '' }).minor_creditor_details
          .bank_account_details?.non_uk_bank_details?.account_number,
      ).toBeNull();
    },
  );

  it('orders active countries with the UK first and requires a replacement even when the old name is missing', () => {
    const ukCountry = countries.refData[0];
    const reference = {
      count: 3,
      refData: [
        { ...ukCountry, country_name: 'Poland', country_id: 616 },
        { ...ukCountry, country_name: 'Austria', country_id: 40 },
        ukCountry,
      ],
    };
    const body = { ...source, address: { lines: ['Test'], countryId: 999 } };
    const entry = mapper.toEntry(header, { body, etag: '"9"' }, reference, false);
    expect(entry.countries.map((country) => country.name)).toEqual(['United Kingdom', 'Austria', 'Poland']);
    expect(entry.context.unavailableCountry).toEqual({ id: 999, name: null });
    expect(entry.form[F.addressLine2]).toBeNull();
    expect(() => mapper.toRequest(entry, entry.form)).toThrow('Select a country');
  });

  it.each(['UK bank account', 'Non-UK bank account'] as const)(
    'keeps returned but incomplete %s details editable and requires the missing fields',
    (type) => {
      const entry = open({ ...source, kind: 'individual', name: { surname: 'Example' }, bank: { type, details: {} } });
      expect(entry.context.banking.access).toBe('editable');
      expect(entry.form[F.firstNames]).toBeNull();
      expect(entry.form[F.title]).toBeNull();
      const isUk = type === 'UK bank account';
      expect(entry.form[F.bankType]).toBe(isUk ? 'uk' : 'non-uk');
      const fields = isUk
        ? [F.ukNameOnAccount, F.ukAccountNumber, F.ukSortCode, F.ukPaymentReference]
        : [F.nonUkNameOnAccount, F.nonUkAccountNumber, F.nonUkPaymentReference];
      for (const field of fields) expect(entry.form[field]).toBeNull();
      expect(() => mapper.toRequest(entry, { ...entry.form, [F.firstNames]: 'Test' })).toThrow('Missing required');
    },
  );

  it('loads every fallback and makes the previous country visible but invalid until a current country is selected', () => {
    const entry = open({
      ...source,
      ...org,
      bank: bank.nonUk,
      address: { lines: ['A', 'B', 'C', 'D', 'E'], country: 'Old', countryId: 999, postcode: 'X' },
    });
    expect(entry.form[F.countryId]).toBeNull();
    expect(entry.context.unavailableCountry).toEqual({ id: 999, name: 'Old' });
    expect(entry.countries).toEqual([{ name: 'United Kingdom', value: 826 }]);
    expect(() => mapper.toRequest(entry, entry.form)).toThrow();
    const saved = mapper.toRequest(entry, { ...entry.form, [F.countryId]: 826 }).minor_creditor_details;
    expect(saved.bank_account_details?.non_uk_bank_details).toMatchObject({
      bic_or_swift_code: bank.nonUk.details!.bic,
      iban: bank.nonUk.details!.iban,
      bank_name: bank.nonUk.details!.bankName,
      branch_code_or_sort_code: '001',
    });
    expect(saved.address_details).toMatchObject({
      address_line_2: 'B',
      address_line_4: 'D',
      address_line_5: 'E',
      postcode: 'X',
    });
  });

  it('refuses ambiguous context, contradictory banking, incomplete reads and unrecognised selections', () => {
    for (const patch of [
      { partyId: -1 },
      { partyId: details.partyId + 1 },
      { creditorAccountId: 0 },
      { address: undefined },
      { address: { lines: [' '], countryId: 826 } },
      { address: { lines: ['X'] } },
      { bank: { ...bank.none, details: details.bank.details } },
      { bank: { type: 'missing' } },
      { bank: null },
    ]) {
      expect(() => open({ ...source, ...patch } as MinorCreditorAccountDetails)).toThrow();
    }
    expect(() => open(source, false, ' ')).toThrow();
    expect(() => mapper.toEntry(header, { body: { ...source, ...org }, etag: '"7"' }, countries, false)).toThrow();
    expect(() => mapper.toEntry(header, { body: source, etag: '"7"' }, { count: 0, refData: [] }, false)).toThrow();
    const entry = open(source);
    for (const field of [F.creditorType, F.bankType, F.countryId, F.lastName, F.ukSortCode]) {
      expect(() => mapper.toRequest(entry, { ...entry.form, [field]: null })).toThrow();
    }
  });
});
