import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component, provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { GuardsCheckStart, provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { httpErrorInterceptor } from '@hmcts/opal-frontend-common/interceptors/http-error';
import { routing as commonRouting } from '@hmcts/opal-frontend-common/pages';
import { AppInsightsService } from '@hmcts/opal-frontend-common/services/app-insights-service';
import { AuthService } from '@hmcts/opal-frontend-common/services/auth-service';
import { OpalUserService } from '@hmcts/opal-frontend-common/services/opal-user-service';
import { OPAL_USER_STATE_MOCK } from '@hmcts/opal-frontend-common/services/opal-user-service/mocks';
import { GlobalStore } from '@hmcts/opal-frontend-common/stores/global';
import { filter, firstValueFrom, of } from 'rxjs';
import { APPLICANT_ACCOUNT_HEADER_MOCK as applicantHeader } from '../../services/opal-maintenance-service/mocks/opal-maintenance-applicant-account.mock';
import { APPLICANT_EDIT_COUNTRIES_MOCK as countries } from '../../services/opal-maintenance-service/mocks/opal-maintenance-applicant-edit-countries.mock';
import {
  APPLICANT_EDIT_DETAILS_MOCK as individual,
  APPLICANT_EDIT_ORGANISATION_MOCK as organisation,
} from '../../services/opal-maintenance-service/mocks/opal-maintenance-applicant-edit.mock';
import { MINOR_CREDITOR_ACCOUNT_HEADER_MOCK as creditorHeader } from '../../services/opal-maintenance-service/mocks/opal-maintenance-minor-creditor-account.mock';
import { MINOR_CREDITOR_ACCOUNT_DETAILS_MOCK as creditorDetails } from '../../services/opal-maintenance-service/mocks/opal-maintenance-minor-creditor-details.mock';
import {
  RESPONDENT_ACCOUNT_HEADER_MOCK as respondentHeader,
  RESPONDENT_ACCOUNT_AT_A_GLANCE_MOCK as summary,
} from '../../services/opal-maintenance-service/mocks/opal-maintenance-respondent-account.mock';
import { RESPONDENT_AUTHORITY_MOCKS as authorities } from '../../services/opal-maintenance-service/mocks/opal-maintenance-respondent-authority.mock';
import { RESPONDENT_EDIT_PARTY_MOCK as party } from '../../services/opal-maintenance-service/mocks/opal-maintenance-respondent-edit.mock';
import { casesAccountDetailsRoutes } from './routing/cases-account-details.routes';
import { CasesAccountComponent } from './cases-account.component';

@Component({ template: '' })
class OtherPage {
  readonly isDirty = true;
}

describe('CasesAccountComponent', () => {
  it('allows unloading before activation, on a non-editor and after deactivation', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'account', component: CasesAccountComponent, children: [{ path: 'other', component: OtherPage }] },
        ]),
      ],
    });
    const harness = await RouterTestingHarness.create('/account');
    const unload = () => window.dispatchEvent(new Event('beforeunload', { cancelable: true }));
    expect(unload()).toBe(true);
    await harness.navigateByUrl('/account/other');
    expect(unload()).toBe(true);
    await harness.navigateByUrl('/account');
    expect(unload()).toBe(true);
  });
});

const respondent = { role: 'respondent', id: respondentHeader.respondentAccountId, header: respondentHeader };
const applicant = { role: 'applicant', id: applicantHeader.applicantAccountId, header: applicantHeader };
const creditor = { role: 'minor-creditor', id: creditorHeader.creditorAccountId, header: creditorHeader };
const api = '/opal-maintenance-service';
const version = { headers: { ETag: '"7"' } };
const partyPath = '/respondent-account-party';

function applicantChange(details: typeof individual, field: string) {
  return {
    ...applicant,
    header: { ...applicantHeader, kind: details.kind, name: details.name },
    path: 'applicant/change',
    field: 'create_casefile_applicant_' + details.kind + '_' + field,
    load(http: HttpTestingController, url: string) {
      http.expectOne(url).flush(details, version);
      http.expectOne(api + '/countries?active=true').flush(countries);
    },
  };
}

const sharedEditors = [
  {
    ...respondent,
    path: 'respondent/change',
    field: 'create_casefile_respondent_details_first_names',
    load(http: HttpTestingController, url: string) {
      http.expectOne(url + partyPath).flush(party, version);
      http
        .expectOne(api + '/countries?active=true')
        .flush({ count: 1, refData: [{ country_id: 1, country_name: 'Poland', active: true }] });
    },
  },
  applicantChange(individual, 'first_names'),
  applicantChange(organisation, 'name'),
  {
    ...respondent,
    path: 'authority/change',
    field: 'create_casefile_central_authority_remo_reference',
    load(http: HttpTestingController, url: string) {
      http.expectOne(url + '/authority').flush(authorities.retainedReferences, version);
      http.expectOne((req) => req.url === api + '/major-creditors').flush({ count: 0, refData: [] });
    },
  },
];

const editors = [
  ...sharedEditors,
  {
    ...creditor,
    path: 'creditor/change',
    field: 'create_casefile_minor_creditor_first_names',
    load(http: HttpTestingController, url: string) {
      http
        .expectOne(url)
        .flush(
          { ...creditorDetails, address: { ...creditorDetails.address, countryId: 826, country: 'United Kingdom' } },
          version,
        );
      http.expectOne(api + '/countries?active=true').flush(countries);
    },
  },
  {
    ...respondent,
    path: 'comment/change',
    field: 'comment',
    load(http: HttpTestingController, url: string) {
      http.expectOne(url + '/at-a-glance').flush(summary, version);
    },
  },
  { ...respondent, path: 'case-type/change', field: 'caseType-1', load: undefined },
  ...[respondent, applicant, creditor].map((account) => ({
    ...account,
    path: 'note/add',
    field: 'note',
    load: undefined,
  })),
];

function expectUnload(warn: boolean) {
  const event = new Event('beforeunload', { cancelable: true });
  window.dispatchEvent(event);
  expect(event.defaultPrevented).toBe(warn);
}

describe.each(editors)('$role $path ($field) through the account outlet', (editor) => {
  const url = '/cases/account/' + editor.role + '/' + editor.id + '/' + editor.path;
  const resource = api + '/' + editor.role + '-accounts/' + editor.id;
  const target = '/error/permission-denied';
  let harness: RouterTestingHarness;
  let router: Router;
  let http: HttpTestingController;
  let field: HTMLInputElement | HTMLTextAreaElement;
  let original: string;
  const confirm = vi.fn(() => false);
  const changed = editor.field === 'note' ? ' ' : 'CHANGED';

  beforeEach(async () => {
    const user = structuredClone(OPAL_USER_STATE_MOCK);
    user.status = 'active';
    user.business_unit_users[0].business_unit_id = 44;
    user.business_unit_users[0].permissions = [6, 7, 32].map((permission_id) => ({
      permission_id,
      permission_name: 'Synthetic',
    }));
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        provideRouter([...casesAccountDetailsRoutes, ...commonRouting]),
        provideHttpClient(withInterceptors([httpErrorInterceptor])),
        provideHttpClientTesting(),
        { provide: AppInsightsService, useValue: { logException: vi.fn() } },
        { provide: AuthService, useValue: { checkAuthenticated: () => of(true) } },
        { provide: OpalUserService, useValue: { getLoggedInUserState: () => of(user) } },
      ],
    });
    const global = TestBed.inject(GlobalStore);
    global.setUserState(user);
    global.setFeatureFlags({ 'release-1c-rm-account-details': true });
    http = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    harness = await RouterTestingHarness.create();
    const entering = harness.navigateByUrl(url);
    (await vi.waitFor(() => http.expectOne(resource + '/header-summary'))).flush(editor.header, version);
    await entering;
    editor.load?.(http, resource);
    harness.detectChanges();
    TestBed.tick();
    field = harness.routeNativeElement!.querySelector<HTMLInputElement | HTMLTextAreaElement>('#' + editor.field)!;
    original = field.value;
    confirm.mockReset();
    vi.spyOn(window, 'confirm').mockImplementation(confirm);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    http.verify();
  });

  function edit(restore = false) {
    if (editor.path === 'case-type/change') {
      harness.routeNativeElement!.querySelector<HTMLInputElement>(restore ? '#caseType-0' : '#caseType-1')!.click();
    } else {
      const restored = editor.field === 'comment' ? ' ' + original + ' ' : original;
      field.value = restore ? restored : changed;
      field.dispatchEvent(new Event('input', { bubbles: true }));
    }
    harness.detectChanges();
  }

  it('leaves a clean editor without either warning', async () => {
    expectUnload(false);
    expect(await router.navigateByUrl(target)).toBe(true);
    expect(confirm).not.toHaveBeenCalled();
  });

  it('uses the live form rule for both warnings after editing and restoring the value', async () => {
    edit();
    expectUnload(true);
    expect(confirm).not.toHaveBeenCalled();
    expect(await router.navigateByUrl(target)).toBe(false);
    expect(confirm).toHaveBeenCalledOnce();
    confirm.mockClear();
    edit(true);
    expect(field.isConnected).toBe(true);
    expectUnload(false);
    expect(confirm).not.toHaveBeenCalled();
    expect(await router.navigateByUrl(target)).toBe(true);
    expect(confirm).not.toHaveBeenCalled();
  });

  function writeRequest() {
    if (editor.field === 'note') return { method: 'POST', url: api + '/notes' };
    if (editor.path === 'respondent/change') return { method: 'PUT', url: resource + partyPath };
    return { method: 'PATCH', url: resource };
  }

  if (sharedEditors.some(({ field }) => field === editor.field)) {
    function saveOnce() {
      const form = harness.routeNativeElement!.querySelector('form')!;
      const submit = () => form.dispatchEvent(new SubmitEvent('submit', { bubbles: true, cancelable: true }));
      submit();
      harness.detectChanges();
      expect(form.hasAttribute('inert')).toBe(true);
      submit();
      return http.expectOne(writeRequest());
    }

    it('allows unload after restoration but holds in-app departure until the write settles', async () => {
      edit();
      edit(true);
      const write = saveOnce();
      const checking = firstValueFrom(router.events.pipe(filter((event) => event instanceof GuardsCheckStart)));
      const leaving = router.navigateByUrl(target);
      await checking;
      TestBed.tick();
      expect(router.url).toBe(url);
      expect(write.cancelled).toBe(false);
      expectUnload(false);
      expect(confirm).not.toHaveBeenCalled();
      write.flush({});
      expect(await leaving).toBe(true);
      expect(router.url).toBe(target);
      expectUnload(false);
      expect(confirm).not.toHaveBeenCalled();
    });

    it.each(['before', 'after'])('allows leaving when restored %s a recoverable Save failure', async (when) => {
      edit();
      if (when === 'before') edit(true);
      const write = saveOnce();
      expectUnload(when === 'after');
      write.flush({ retriable: true, operation_id: 'SAVE-FAILED' }, { status: 503, statusText: 'Unavailable' });
      harness.detectChanges();
      expect(harness.routeNativeElement!.textContent).toContain('SAVE-FAILED');
      expect(field.isConnected).toBe(true);
      expect(field.value).toBe(when === 'before' ? original : changed);
      expectUnload(when === 'after');
      if (when === 'after') {
        expect(await router.navigateByUrl(target)).toBe(false);
        expect(confirm).toHaveBeenCalledOnce();
        confirm.mockClear();
        edit(true);
      }
      expectUnload(false);
      expect(await router.navigateByUrl(target)).toBe(true);
      expect(router.url).toBe(target);
      expect(confirm).not.toHaveBeenCalled();
    });
  }

  it.each(['success', 'failure'])('waits for one Save and updates both warnings on %s', async (outcome) => {
    edit();
    const form = harness.routeNativeElement!.querySelector('form')!;
    const submit = () => form.dispatchEvent(new SubmitEvent('submit', { bubbles: true, cancelable: true }));
    submit();
    harness.detectChanges();
    submit();
    const write = http.expectOne(writeRequest());
    expect(form.hasAttribute('inert')).toBe(true);
    const checking = firstValueFrom(router.events.pipe(filter((event) => event instanceof GuardsCheckStart)));
    const leaving = router.navigateByUrl(target);
    await checking;
    TestBed.tick();
    expect(router.url).toBe(url);
    expect(write.cancelled).toBe(false);
    expectUnload(true);
    expect(confirm).not.toHaveBeenCalled();
    if (outcome === 'success') {
      write.flush({});
      harness.detectChanges();
      expect(harness.routeNativeElement!.querySelector('#account-editor-return')).not.toBeNull();
      expectUnload(false);
      expect(await leaving).toBe(true);
      expect(confirm).not.toHaveBeenCalled();
    } else {
      write.flush({ retriable: true, operation_id: 'SAVE-FAILED' }, { status: 503, statusText: 'Unavailable' });
      expect(await leaving).toBe(false);
      harness.detectChanges();
      expect(confirm).toHaveBeenCalledOnce();
      expect(harness.routeNativeElement!.textContent).toContain('SAVE-FAILED');
      expect(field.isConnected).toBe(true);
      if (field instanceof HTMLInputElement && field.type === 'radio') expect(field.checked).toBe(true);
      else expect(field.value).toBe(changed);
      expectUnload(true);
      confirm.mockReturnValueOnce(true);
      expect(await router.navigateByUrl(target)).toBe(true);
      expect(confirm).toHaveBeenCalledTimes(2);
    }
    expect(router.url).toBe(target);
    expectUnload(false);
  });
});
