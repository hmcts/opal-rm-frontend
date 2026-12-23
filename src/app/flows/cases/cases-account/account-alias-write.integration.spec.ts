import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { FormArray, FormGroup } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { APPLICANT_ACCOUNT_HEADER_MOCK as applicantHeader } from '../../services/opal-maintenance-service/mocks/opal-maintenance-applicant-account.mock';
import { APPLICANT_EDIT_DETAILS_MOCK as applicant } from '../../services/opal-maintenance-service/mocks/opal-maintenance-applicant-edit.mock';
import { RESPONDENT_ACCOUNT_HEADER_MOCK as respondentHeader } from '../../services/opal-maintenance-service/mocks/opal-maintenance-respondent-account.mock';
import { RESPONDENT_EDIT_PARTY_MOCK as party } from '../../services/opal-maintenance-service/mocks/opal-maintenance-respondent-edit.mock';
import { OpalMaintenanceService } from '../../services/opal-maintenance-service/opal-maintenance.service';
import type { ICasesAccountFormAlias } from '../interfaces/cases-account-form-alias.interface';
import { CasesFormAliasIdentities } from '../utils/cases-form-alias-identities';
import { ApplicantAccountChangeMapperService } from './cases-account-applicant-details/services/applicant-account-change-mapper.service';
import { RespondentAccountChangeMapperService } from './cases-account-respondent-details/services/respondent-account-change-mapper.service';

const first = { aliasId: 17, sequence: 2, forenames: 'First', surname: 'EXAMPLE' };
const second = { aliasId: 23, sequence: 4, forenames: 'Second', surname: 'EXAMPLE' };
const aliases = [second, first];
const retained = { firstNames: 'Second', lastName: 'EXAMPLE' };
const replaced = { firstNames: 'First', lastName: 'EXAMPLE' };

describe.each([
  { action: 'reordering both rows', keepFirst: true, names: [retained, replaced], expected: [second, first] },
  { action: 'deleting the first row', keepFirst: false, names: [retained], expected: [second] },
  {
    action: 'replacing the first row with identical text and adding a name',
    keepFirst: false,
    names: [retained, replaced, { firstNames: 'New', lastName: 'EXAMPLE' }],
    expected: [
      second,
      { sequence: 1, forenames: 'First', surname: 'EXAMPLE' },
      { sequence: 2, forenames: 'New', surname: 'EXAMPLE' },
    ],
  },
])('Account alias writes after $action', ({ keepFirst, names, expected }) => {
  let api: OpalMaintenanceService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        ApplicantAccountChangeMapperService,
        RespondentAccountChangeMapperService,
      ],
    });
    api = TestBed.inject(OpalMaintenanceService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  // The UI removes the last row only. Exercise other orderings at the shared FormGroup identity boundary.
  function edit(rows: ICasesAccountFormAlias[]) {
    const identities = new CasesFormAliasIdentities();
    const groups = new FormArray([new FormGroup({}), new FormGroup({})]);
    identities.remember(groups, rows);
    const original = groups.at(0);
    groups.removeAt(0);
    if (keepFirst) groups.push(original);
    while (groups.length < names.length) groups.push(new FormGroup({}));
    return identities.apply(names, groups);
  }

  it('sends the exact Respondent PUT with only surviving IDs', async () => {
    const source = { ...party, aliases };
    const mapper = TestBed.inject(RespondentAccountChangeMapperService);
    const form = mapper.toFormData(source);
    const baseline = mapper.toRequest(source, form);
    form.create_casefile_respondent_details_aliases = edit(form.create_casefile_respondent_details_aliases);
    const response = firstValueFrom(
      api.replaceRespondentAccountParty(respondentHeader, mapper.toRequest(source, form), '"7"'),
    );
    const put = http.expectOne({
      method: 'PUT',
      url: '/opal-maintenance-service/respondent-accounts/11748/respondent-account-party',
    });
    expect(JSON.parse(String(put.request.serializeBody()))).toStrictEqual({ ...baseline, aliases: expected });
    put.flush({});
    await response;
  });

  it('sends the exact Applicant PATCH with only surviving IDs', async () => {
    const source = { ...applicant, aliases };
    const mapper = TestBed.inject(ApplicantAccountChangeMapperService);
    const form = mapper.individualForm(source);
    const baseline = mapper.toRequest(source, form);
    form.create_casefile_applicant_individual_aliases = edit(form.create_casefile_applicant_individual_aliases);
    const response = firstValueFrom(api.patchApplicantAccount(applicantHeader, mapper.toRequest(source, form), '"7"'));
    const patch = http.expectOne({ method: 'PATCH', url: '/opal-maintenance-service/applicant-accounts/11749' });
    expect(JSON.parse(String(patch.request.serializeBody()))).toStrictEqual({
      applicantDetails: { ...baseline.applicantDetails, aliases: expected },
    });
    patch.flush({});
    await response;
  });
});
