import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { RESPONDENT_EDIT_PARTY_MOCK } from '../../../../services/opal-maintenance-service/mocks/opal-maintenance-respondent-edit.mock';
import { RespondentAccountChangeMapperService } from './respondent-account-change-mapper.service';

describe('Respondent account replacement mapping', () => {
  let mapper: RespondentAccountChangeMapperService;
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [RespondentAccountChangeMapperService] });
    mapper = TestBed.inject(RespondentAccountChangeMapperService);
  });

  it('prepopulates the existing form and makes a complete writable replacement without read-only values', () => {
    const form = mapper.toFormData(RESPONDENT_EDIT_PARTY_MOCK);
    expect(form.create_casefile_respondent_details_country_id).toBe(1);
    expect(form.create_casefile_respondent_details_date_of_birth).toBe('08/06/1982');
    const request = mapper.toRequest(RESPONDENT_EDIT_PARTY_MOCK, form);
    expect(request.partyId).toBe(RESPONDENT_EDIT_PARTY_MOCK.partyId);
    expect(request.aliases).toEqual(
      [...(RESPONDENT_EDIT_PARTY_MOCK.aliases ?? [])].sort((left, right) => left.sequence - right.sequence),
    );
    for (const key of ['age', 'version', 'respondentAccountId', 'respondentAccountPartyId'])
      expect(request).not.toHaveProperty(key);
    expect(request.address).toEqual({ lines: ['1 Example Road', 'Synthetic Town'], postcode: '00-001', countryId: 1 });
  });

  it('preserves exact unchanged optional values despite creation trimming', () => {
    const party = {
      ...RESPONDENT_EDIT_PARTY_MOCK,
      mainEmail: '  synthetic@example.test  ',
      otherEmail: null,
      otherPersonalInformation: '',
    };
    const form = mapper.toFormData(party);
    form.create_casefile_respondent_details_first_names = 'Changed';
    const request = mapper.toRequest(party, form);
    expect(request.mainEmail).toBe(party.mainEmail);
    expect(request.otherEmail).toBeNull();
    expect(request.otherPersonalInformation).toBe('');
    expect(request.name.forenames).toBe('Changed');
  });

  it('uses provisional omission only for intentional removals, and an empty list for removed aliases', () => {
    const form = mapper.toFormData(RESPONDENT_EDIT_PARTY_MOCK);
    form.create_casefile_respondent_details_send_correspondence_to_third_party = false;
    form.create_casefile_respondent_details_other_email_address = '';
    form.create_casefile_respondent_details_add_aliases = false;
    const request = mapper.toRequest(RESPONDENT_EDIT_PARTY_MOCK, form);
    expect(request).not.toHaveProperty('thirdParty');
    expect(request).not.toHaveProperty('otherEmail');
    expect(request.aliases).toEqual([]);
  });

  it('retains existing alias metadata and assigns a free sequence, without an ID, to a new row', () => {
    const form = mapper.toFormData(RESPONDENT_EDIT_PARTY_MOCK);
    form.create_casefile_respondent_details_aliases.reverse();
    form.create_casefile_respondent_details_aliases[0].firstNames = 'Edited';
    form.create_casefile_respondent_details_aliases.push({ firstNames: 'New', lastName: 'ROW' });
    const request = mapper.toRequest(RESPONDENT_EDIT_PARTY_MOCK, form);
    expect(request.aliases[0]).toEqual({ aliasId: 102, sequence: 2, forenames: 'Edited', surname: 'Example' });
    expect(request.aliases[2]).toEqual({ sequence: 3, forenames: 'New', surname: 'ROW' });
  });
  it('prepopulates absent optional data without inventing values', () => {
    const party = {
      ...RESPONDENT_EDIT_PARTY_MOCK,
      name: { forenames: 'Synthetic', surname: 'Example' },
      dateOfBirth: undefined,
      nationalInsuranceNumber: undefined,
      otherPersonalInformation: undefined,
      mainEmail: undefined,
      otherEmail: undefined,
      mainTelephone: undefined,
      otherTelephone: undefined,
      aliases: null,
      thirdParty: null,
      employment: null,
      restricted: false,
      restrictionReason: undefined,
      address: { lines: ['1 Example Road'], countryId: 1 },
    };
    const form = mapper.toFormData(party);
    expect(form.create_casefile_respondent_details_title).toBeNull();
    const request = mapper.toRequest(party, form);
    expect(request).not.toHaveProperty('dateOfBirth');
    expect(request).not.toHaveProperty('mainEmail');
    expect(request.aliases).toEqual([]);
    expect(request.restricted).toBe(false);
  });

  it('retains all five address positions and can add a previously absent optional group', () => {
    const party = {
      ...RESPONDENT_EDIT_PARTY_MOCK,
      thirdParty: null,
      address: { lines: ['1 Example Road', '', 'Area', 'Town', 'Region'], countryId: 1 },
    };
    const form = mapper.toFormData(party);
    Object.assign(form, {
      create_casefile_respondent_details_send_correspondence_to_third_party: true,
      create_casefile_respondent_details_third_party_name_or_organisation: 'New contact',
      create_casefile_respondent_details_third_party_relationship: 'Representative',
      create_casefile_respondent_details_third_party_address_line_1: '2 Example Road',
      create_casefile_respondent_details_third_party_country_id: 1,
    });
    const request = mapper.toRequest(party, form);
    expect(request.thirdParty?.name).toBe('New contact');
    expect(request.thirdParty?.address?.countryId).toBe(1);
    expect(request.address?.lines).toEqual(party.address.lines);
  });

  it('leaves optional group fields empty without inventing values', () => {
    const party = {
      ...RESPONDENT_EDIT_PARTY_MOCK,
      aliases: [{ aliasId: 1, sequence: 1, forenames: 'Alias', surname: 'Example' }],
      thirdParty: {
        name: 'Contact',
        relationship: 'Representative',
        address: { lines: ['1 Example Road'], countryId: 1 },
      },
      employment: { name: 'Employer', address: { lines: ['1 Example Road'], countryId: 1 } },
    };
    const form = mapper.toFormData(party);
    expect(form.create_casefile_respondent_details_third_party_reference).toBeNull();
    expect(form.create_casefile_respondent_details_employee_reference).toBeNull();
    expect(form.create_casefile_respondent_details_aliases[0].firstNames).toBe('Alias');
  });

  it('refuses incomplete addresses and an alias replacement with no available sequence', () => {
    expect(() => mapper.toFormData({ ...RESPONDENT_EDIT_PARTY_MOCK, address: null })).toThrow();
    expect(() => mapper.toFormData({ ...RESPONDENT_EDIT_PARTY_MOCK, address: { lines: [] } })).toThrow();
    const form = mapper.toFormData(RESPONDENT_EDIT_PARTY_MOCK);
    form.create_casefile_respondent_details_aliases = Array.from({ length: 5 }, (_, index) => ({
      firstNames: 'Alias',
      lastName: 'EXAMPLE',
      aliasId: index + 1,
      sequence: index + 1,
    }));
    form.create_casefile_respondent_details_aliases.push({ firstNames: 'New', lastName: 'ROW' });
    expect(() => mapper.toRequest(RESPONDENT_EDIT_PARTY_MOCK, form)).toThrow('Missing alias sequence');
  });
  it('rejects incomplete required write data before enabling an editor that could not save', () => {
    expect(() =>
      mapper.toFormData({ ...RESPONDENT_EDIT_PARTY_MOCK, aliases: [{ aliasId: 1, sequence: 1, surname: 'Example' }] }),
    ).toThrow();
    expect(() =>
      mapper.toFormData({
        ...RESPONDENT_EDIT_PARTY_MOCK,
        thirdParty: { name: 'Contact', address: RESPONDENT_EDIT_PARTY_MOCK.address },
      }),
    ).toThrow();
  });
});
