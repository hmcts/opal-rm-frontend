import { APPLICANT_EDIT_COUNTRIES_MOCK as countries } from '../../../../services/opal-maintenance-service/mocks/opal-maintenance-applicant-edit-countries.mock';
import { TestBed } from '@angular/core/testing';
import { ApplicantAccountChangeMapperService } from './applicant-account-change-mapper.service';
import { APPLICANT_EDIT_DETAILS_MOCK as details } from '../../../../services/opal-maintenance-service/mocks/opal-maintenance-applicant-edit.mock';
import { APPLICANT_ACCOUNT_HEADER_MOCK as header } from '../../../../services/opal-maintenance-service/mocks/opal-maintenance-applicant-account.mock';
import type { ApplicantAccountDetails } from '../../../../services/opal-maintenance-service/interfaces/opal-maintenance-applicant-details.interface';

describe('Applicant authorised complete PATCH mapping', () => {
  let mapper: ApplicantAccountChangeMapperService;
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [ApplicantAccountChangeMapperService] });
    mapper = TestBed.inject(ApplicantAccountChangeMapperService);
  });
  it('retains exact known values, emits known absent optional values as null and excludes service-owned data', () => {
    const source = {
      ...details,
      name: { ...details.name, forenames: ' Synthetic ' },
      otherEmail: '',
      otherTelephone: undefined,
    };
    const request = mapper.toRequest(source, mapper.individualForm(source));
    expect(request.applicantDetails.name.forenames).toBe(' Synthetic ');
    expect(request.applicantDetails.otherEmail).toBe('');
    expect(request.applicantDetails.otherTelephone).toBeNull();
    expect(request.applicantDetails).not.toHaveProperty('age');
    for (const key of [
      'applicantAccountId',
      'respondentAccountId',
      'applicantAccountPartyId',
      'partyId',
      'kind',
      'pay_by_bacs',
      'paymentMethod',
    ])
      expect(request.applicantDetails).not.toHaveProperty(key);
    expect(request.applicantDetails.address).toEqual({
      lines: ['1 Example Road', 'Example Town'],
      postcode: 'AB1 2CD',
      countryId: 826,
    });
  });
  it('uses explicit null for deliberate clears and sends the complete alias replacement', () => {
    const form = mapper.individualForm(details);
    form.create_casefile_applicant_individual_main_email_address = '';
    form.create_casefile_applicant_individual_send_correspondence_to_third_party = false;
    form.create_casefile_applicant_individual_restricted_information = false;
    form.create_casefile_applicant_individual_add_aliases = false;
    const patch = mapper.toRequest(details, form).applicantDetails;
    expect(patch).toMatchObject({
      mainEmail: null,
      thirdParty: null,
      restricted: false,
      restrictionReason: null,
      aliases: [],
    });
  });
  it('keeps alias IDs and order, allocates unused sequence values and rejects forged identities', () => {
    const source = { ...details, aliases: [{ aliasId: 5, sequence: 4, forenames: ' Before ', surname: 'Alias' }] };
    const form = mapper.individualForm(source);
    form.create_casefile_applicant_individual_aliases.push({ firstNames: 'New', lastName: 'Alias' });
    expect(mapper.toRequest(source, form).applicantDetails.aliases).toEqual([
      { aliasId: 5, sequence: 4, forenames: ' Before ', surname: 'Alias' },
      { sequence: 1, forenames: 'New', surname: 'Alias' },
    ]);
    form.create_casefile_applicant_individual_aliases[1] = {
      firstNames: 'Forged',
      lastName: 'Alias',
      aliasId: 99,
      sequence: 1,
    };
    expect(() => mapper.toRequest(source, form)).toThrow('Invalid retained alias');
  });
  it('omits all organisation-hidden groups even if the read contains individual-only legacy data', () => {
    const source: ApplicantAccountDetails = {
      ...details,
      kind: 'organisation',
      name: { organisationName: 'SYNTHETIC ORG' },
      foreignAuthorityReference: 'SYNTHETIC01',
    };
    const form = mapper.organisationForm(source);
    const patch = mapper.toRequest(source, form).applicantDetails;
    expect(patch.name).toEqual({ organisationName: 'SYNTHETIC ORG' });
    for (const key of ['aliases', 'dateOfBirth', 'thirdParty', 'restricted', 'restrictionReason'])
      expect(patch).not.toHaveProperty(key);
    expect(patch.foreignAuthorityReference).toBe('SYNTHETIC01');
  });
  it.each([null, undefined])('omits withheld bank type and values rather than sending removals: %s', (bank) => {
    const source = { ...details, bank };
    expect(mapper.toRequest(source, mapper.individualForm(source)).applicantDetails).not.toHaveProperty('bank');
  });
  it('normalises UK sort codes while preserving zeroes and makes non-UK and None transitions explicit', () => {
    const source = { ...details, bank: { ...details.bank!, sortCode: '00-11-22' } };
    const form = mapper.individualForm(source);
    expect(mapper.toRequest(source, form).applicantDetails.bank?.sortCode).toBe('001122');
    form.create_casefile_applicant_individual_bank_type = 'non-uk';
    form.create_casefile_applicant_individual_non_uk_bank_name_on_account = 'Synthetic';
    form.create_casefile_applicant_individual_non_uk_bank_payment_reference = 'Example';
    const foreign = mapper.toRequest(source, form).applicantDetails.bank;
    expect(foreign).toMatchObject({
      type: 'Non-UK bank account',
      bic: null,
      iban: null,
      sortCode: null,
      accountNumber: null,
    });
    form.create_casefile_applicant_individual_bank_type = 'none';
    expect(mapper.toRequest(source, form).applicantDetails.bank).toMatchObject({
      type: 'None or not applicable',
      nameOnAccount: null,
      paymentReference: null,
      bic: null,
      iban: null,
    });
    form.create_casefile_applicant_individual_bank_type = null;
    expect(() => mapper.toRequest(source, form)).toThrow('Select a bank type');
  });
  it('opens unavailable countries as pristine choices requiring replacement, independently for both controls', () => {
    const source = {
      ...details,
      address: { ...details.address!, countryId: 999, country: undefined },
      thirdParty: {
        ...details.thirdParty!,
        address: { ...details.thirdParty!.address!, countryId: 998, country: 'Previous example' },
      },
    };
    const entry = mapper.toEntry(header, { body: source, etag: '"original"' }, countries);
    expect(entry.context.unavailableCountries).toEqual({
      main: { id: 999, name: null },
      thirdParty: { id: 998, name: 'Previous example' },
    });
    expect(entry.form).toMatchObject({
      create_casefile_applicant_individual_country_id: null,
      create_casefile_applicant_individual_third_party_country_id: null,
    });
    expect(entry.countries).toEqual([{ name: 'United Kingdom', value: 826 }]);
    expect(() => mapper.toRequest(source, entry.form)).toThrow('Select an authoritative Applicant country');
    const removed = mapper.individualForm(source);
    removed.create_casefile_applicant_individual_country_id = 826;
    removed.create_casefile_applicant_individual_third_party_country_id = null;
    removed.create_casefile_applicant_individual_send_correspondence_to_third_party = false;
    expect(mapper.toRequest(source, removed).applicantDetails.thirdParty).toBeNull();
  });
  it.each(['applicantAccountId', 'respondentAccountId', 'applicantAccountPartyId', 'partyId'] as const)(
    'rejects a mismatched %s before editing, independently of ETags',
    (key) => {
      for (const etag of ['"original"', '"different"', null])
        expect(() =>
          mapper.toEntry(header, { body: { ...details, [key]: details[key] + 1 }, etag }, countries),
        ).toThrow();
    },
  );
  it('rejects malformed edit context while keeping missing/unknown optional values unknown', () => {
    for (const source of [
      { ...details, address: undefined },
      { ...details, thirdParty: { ...details.thirdParty!, address: null } },
      { ...details, address: { ...details.address!, countryId: undefined } },
      { ...details, aliases: [...details.aliases!, ...details.aliases!] },
    ])
      expect(() => mapper.toEntry(header, { body: source, etag: '"original"' }, countries)).toThrow();
    expect(() => mapper.toEntry(header, { body: details, etag: ' ' }, countries)).toThrow();
    expect(() => mapper.toEntry(header, { body: details, etag: '"original"' }, { count: 0, refData: [] })).toThrow(
      'No authoritative countries',
    );
    const source = {
      ...details,
      restricted: undefined,
      restrictionReason: undefined,
      aliases: undefined,
      thirdParty: null,
      dateOfBirth: undefined,
      age: undefined,
    };
    const form = mapper.individualForm(source);
    const patch = mapper.toRequest(source, form).applicantDetails;
    expect(patch).not.toHaveProperty('restricted');
    expect(patch).not.toHaveProperty('restrictionReason');
    expect(patch).toMatchObject({ aliases: [], thirdParty: null, dateOfBirth: null });
    const entry = mapper.toEntry(header, { body: source, etag: '"original"' }, countries);
    expect(entry.context.age).toBeNull();
  });
  it('opens sparse organisations with unavailable countries and every permitted bank type without individual fields', () => {
    const source: ApplicantAccountDetails = {
      ...details,
      kind: 'organisation',
      name: { organisationName: 'SYNTHETIC' },
      foreignAuthorityReference: undefined,
      bank: { type: 'None or not applicable' },
      address: { ...details.address!, countryId: 999 },
    };
    const entry = mapper.toEntry(
      { ...header, kind: 'organisation', name: source.name },
      { body: source, etag: '"original"' },
      countries,
    );
    expect(entry.form).toMatchObject({
      create_casefile_applicant_organisation_country_id: null,
      create_casefile_applicant_organisation_bank_type: 'none',
    });
    expect(entry.context.unavailableCountries.main?.id).toBe(999);
    const form = mapper.organisationForm(source);
    form.create_casefile_applicant_organisation_country_id = 826;
    expect(mapper.toRequest(source, form).applicantDetails.foreignAuthorityReference).toBeNull();
  });
  it('maps sparse non-UK banking and optional fields as known absent values', () => {
    const source: ApplicantAccountDetails = {
      ...details,
      name: { surname: 'EXAMPLE' },
      aliases: [{ aliasId: 1, sequence: 1, surname: 'ALIAS' }],
      mainEmail: undefined,
      mainTelephone: undefined,
      thirdParty: { name: 'Representative', address: { lines: ['2 Example Road'], countryId: 826 } },
      bank: { type: 'Non-UK bank account' },
      restrictionReason: undefined,
    };
    const form = mapper.individualForm(source);
    const patch = mapper.toRequest(source, form).applicantDetails;
    expect(patch).toMatchObject({
      name: { title: null, forenames: null, surname: 'EXAMPLE' },
      mainEmail: null,
      mainTelephone: null,
      restrictionReason: null,
      aliases: [{ aliasId: 1, forenames: null, surname: 'ALIAS' }],
      thirdParty: { relationship: null, reference: null },
    });
    expect(patch.bank).toMatchObject({
      type: 'Non-UK bank account',
      bic: null,
      iban: null,
      branchCode: null,
      bankName: null,
    });
    expect(patch.address?.postcode).toBe('AB1 2CD');
  });
  it('preserves interior address blanks and rejects a mismatched form or invalid alias replacement', () => {
    const source = { ...details, address: { lines: ['1 Example Road', '', 'Example City'], countryId: 826 } };
    const form = mapper.individualForm(source);
    form.create_casefile_applicant_individual_address_line_3 = 'Changed City';
    expect(mapper.toRequest(source, form).applicantDetails.address?.lines).toEqual([
      '1 Example Road',
      '',
      'Changed City',
    ]);
    expect(() => mapper.toRequest(details, mapper.organisationForm({ ...details, kind: 'organisation' }))).toThrow(
      'Invalid Applicant form kind',
    );
    form.create_casefile_applicant_individual_aliases = Array.from({ length: 6 }, () => ({
      firstNames: 'New',
      lastName: 'Alias',
    }));
    expect(() => mapper.toRequest(source, form)).toThrow('Too many Applicant aliases');
    form.create_casefile_applicant_individual_aliases = [
      form.create_casefile_applicant_individual_aliases[0],
      { firstNames: 'Retained', lastName: 'Alias', aliasId: 1, sequence: 1 },
      { firstNames: 'Duplicate', lastName: 'Alias', aliasId: 1, sequence: 1 },
    ];
    expect(() => mapper.toRequest(source, form)).toThrow('Invalid retained alias');
  });

  it('orders multiple aliases by their saved sequence and keeps identity when their names change', () => {
    const source = {
      ...details,
      aliases: [
        { aliasId: 10, sequence: 4, forenames: 'Fourth', surname: 'Alias' },
        { aliasId: 20, sequence: 2, forenames: 'Second', surname: 'Alias' },
      ],
    };
    const form = mapper.individualForm(source);
    expect(form.create_casefile_applicant_individual_aliases.map((alias) => alias.aliasId)).toEqual([20, 10]);
    form.create_casefile_applicant_individual_aliases[0].firstNames = 'Edited';
    expect(mapper.toRequest(source, form).applicantDetails.aliases).toEqual([
      { aliasId: 20, sequence: 2, forenames: 'Edited', surname: 'Alias' },
      { aliasId: 10, sequence: 4, forenames: 'Fourth', surname: 'Alias' },
    ]);
  });
  it('allows missing stored UK bank fields to be corrected before the authorised save', () => {
    const source = { ...details, bank: { ...details.bank!, sortCode: null } };
    const entry = mapper.toEntry(header, { body: source, etag: '"original"' }, countries);
    expect(entry.form).toMatchObject({ create_casefile_applicant_individual_uk_bank_sort_code: null });
    const form = mapper.individualForm(source);
    form.create_casefile_applicant_individual_uk_bank_sort_code = '00-11-22';
    expect(mapper.toRequest(source, form).applicantDetails.bank?.sortCode).toBe('001122');
  });
});
