import { By } from '@angular/platform-browser';
import { AccountDetailsFreshnessComponent } from '../../components/account-details-freshness/account-details-freshness.component';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Component, provideZonelessChangeDetection } from '@angular/core';
import { GuardsCheckStart, NavigationEnd, provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routing as commonRouting } from '@hmcts/opal-frontend-common/pages';
import { httpErrorInterceptor } from '@hmcts/opal-frontend-common/interceptors/http-error';
import { AuthService } from '@hmcts/opal-frontend-common/services/auth-service';
import { AppInsightsService } from '@hmcts/opal-frontend-common/services/app-insights-service';
import { OpalUserService } from '@hmcts/opal-frontend-common/services/opal-user-service';
import { OPAL_USER_STATE_MOCK } from '@hmcts/opal-frontend-common/services/opal-user-service/mocks';
import { GlobalStore } from '@hmcts/opal-frontend-common/stores/global';
import { filter, firstValueFrom, of, Subject } from 'rxjs';
import { PERMISSIONS } from '@app/constants/permissions.constant';
import { APPLICANT_ACCOUNT_HEADER_MOCK as header } from '../../../../services/opal-maintenance-service/mocks/opal-maintenance-applicant-account.mock';
import { APPLICANT_EDIT_DETAILS_MOCK as details } from '../../../../services/opal-maintenance-service/mocks/opal-maintenance-applicant-edit.mock';
import { APPLICANT_EDIT_COUNTRIES_MOCK as countries } from '../../../../services/opal-maintenance-service/mocks/opal-maintenance-applicant-edit-countries.mock';
import type { ApplicantAccountDetails } from '../../../../services/opal-maintenance-service/interfaces/opal-maintenance-applicant-details.interface';
import { casesAccountDetailsRoutes } from '../../routing/cases-account-details.routes';

@Component({ template: '<h1>Destination</h1>' })
class DestinationPage {}
describe('Applicant Change through real routes and HTTP errors', () => {
  const account = `/cases/account/applicant/${header.applicantAccountId}`;
  const editor = account + '/applicant/change';
  const api = `/opal-maintenance-service/applicant-accounts/${header.applicantAccountId}`;
  let http: HttpTestingController;
  let router: Router;
  let harness: RouterTestingHarness;
  let destination: Subject<boolean>;
  beforeEach(async () => {
    destination = new Subject<boolean>();
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        provideRouter([
          ...casesAccountDetailsRoutes,
          ...commonRouting,
          { path: 'destination', component: DestinationPage, canActivate: [() => destination] },
        ]),
        provideHttpClient(withInterceptors([httpErrorInterceptor])),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: { checkAuthenticated: () => of(true) } },
        { provide: OpalUserService, useValue: { getLoggedInUserState: () => of({ status: 'active' }) } },
        { provide: AppInsightsService, useValue: { logException: vi.fn() } },
      ],
    });
    const user = structuredClone(OPAL_USER_STATE_MOCK);
    user.status = 'active';
    user.business_unit_users[0].business_unit_id = 44;
    user.business_unit_users[0].permissions = ['search-and-view-accounts', 'account-maintenance'].map((key) => ({
      permission_id: PERMISSIONS[key as keyof typeof PERMISSIONS],
      permission_name: key,
    }));
    TestBed.inject(GlobalStore).setUserState(user);
    TestBed.inject(GlobalStore).setFeatureFlags({ 'release-1c-rm-account-details': true });
    http = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    harness = await RouterTestingHarness.create();
  });
  afterEach(() => {
    vi.restoreAllMocks();
    http.verify();
  });
  const getDetails = () => http.expectOne((request) => request.method === 'GET' && request.url === api);
  function finishDetails(body = details): void {
    getDetails().flush(body, { headers: { ETag: '"original"' } });
  }
  function finishCountries(): void {
    const request = http.expectOne((request) => request.url === '/opal-maintenance-service/countries');
    expect(request.request.params.get('active')).toBe('true');
    request.flush(countries);
  }
  async function start(body: ApplicantAccountDetails = details, fragment = 'party-details'): Promise<void> {
    const navigation = harness.navigateByUrl(editor + '#' + fragment);
    (await vi.waitFor(() => http.expectOne(api + '/header-summary'))).flush({
      ...header,
      kind: body.kind,
      name: body.name,
    });
    await navigation;
    harness.detectChanges();
  }
  async function open(body: ApplicantAccountDetails = details, fragment = 'party-details'): Promise<void> {
    await start(body, fragment);
    finishDetails(body);
    finishCountries();
    harness.detectChanges();
    TestBed.tick();
  }
  function enter(name: string, value: string, kind = 'individual'): HTMLInputElement {
    const input = harness.routeNativeElement!.querySelector<HTMLInputElement>(
      '#create_casefile_applicant_' + kind + '_' + name,
    )!;
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    harness.detectChanges();
    return input;
  }
  function save(): void {
    harness
      .routeNativeElement!.querySelector('form')!
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    harness.detectChanges();
  }
  const patch = () => http.expectOne((request) => request.url === api && request.method === 'PATCH');
  it.each(['details', 'countries'])(
    'opens after one Header while %s is pending, with visible loading',
    async (held) => {
      await start();
      if (held === 'details') finishCountries();
      else finishDetails();
      harness.detectChanges();
      expect(harness.routeNativeElement!.querySelector('output')?.textContent).toContain('Loading Applicant details');
      expect(harness.routeNativeElement!.querySelector('form')).toBeNull();
      http.expectNone(api + '/header-summary');
      if (held === 'details') finishDetails();
      else finishCountries();
      harness.detectChanges();
      expect(harness.routeNativeElement!.querySelector('form')).not.toBeNull();
    },
  );
  it('keeps the active draft and original version while moving between section fragments', async () => {
    await open();
    enter('first_names', 'Retained');
    await router.navigateByUrl(editor + '#bank-details');
    harness.detectChanges();
    TestBed.tick();
    expect(
      harness.routeNativeElement!.querySelector<HTMLInputElement>('#create_casefile_applicant_individual_first_names')!
        .value,
    ).toBe('Retained');
    http.expectNone(api + '/header-summary');
    save();
    const request = patch();
    expect(request.request.headers.get('If-Match')).toBe('"original"');
    request.flush({ retriable: true, operation_id: 'SAVE-REJECTED' }, { status: 503, statusText: 'Unavailable' });
    harness.detectChanges();
    expect(harness.routeNativeElement!.textContent).toContain('SAVE-REJECTED');
  });
  it('saves one complete authorised group, then reads and announces changed values on the Applicant tab', async () => {
    await open();
    enter('first_names', 'Updated');
    enter('main_email_address', 'updated@example.test');
    save();
    const request = patch();
    expect(request.request.params.keys()).toEqual([]);
    expect(request.request.headers.get('If-Match')).toBe('"original"');
    expect(request.request.headers.get('Business-Unit-Id')).toBe('44');
    expect(Object.keys(request.request.body)).toEqual(['applicantDetails']);
    expect(request.request.body.applicantDetails).toMatchObject({
      name: { forenames: 'Updated' },
      mainEmail: 'updated@example.test',
      aliases: [{ aliasId: 1, sequence: 1 }],
      address: { countryId: 826 },
    });
    const changed = { ...details, name: { ...details.name, forenames: 'Updated' }, mainEmail: 'updated@example.test' };
    request.flush(null, { status: 204, statusText: 'No Content' });
    (await vi.waitFor(() => http.expectOne(api + '/header-summary'))).flush(
      { ...header, name: changed.name },
      { headers: { ETag: '"saved"' } },
    );
    (
      await vi.waitFor(() => {
        harness.detectChanges();
        return getDetails();
      })
    ).flush(changed, { headers: { ETag: '"saved"' } });
    await vi.waitFor(() => {
      harness.detectChanges();
      expect(router.url).toBe(account + '/details#applicant');
      expect(harness.routeNativeElement!.textContent).toContain('Applicant details updated.');
      expect(harness.routeNativeElement!.textContent).toContain('updated@example.test');
    });
    const confirmation = harness
      .routeDebugElement!.queryAll(By.directive(AccountDetailsFreshnessComponent))
      .find((item) => item.componentInstance.idPrefix() === 'applicant-saved')!;
    confirmation.componentInstance.dismissConfirmation.emit();
    harness.detectChanges();
    expect(harness.routeNativeElement!.textContent).not.toContain('Applicant details updated.');
    http.expectNone((request) => request.method === 'PATCH');
  });
  it.each([false, true])(
    'retains confirmation and restores Return focus only when focus fell back to the body: %s',
    async (outsideFocus) => {
      await open();
      enter('first_names', 'Saved');
      save();
      const outside = document.createElement('button');
      document.body.append(outside);
      outside.focus();
      if (!outsideFocus) outside.remove();
      try {
        patch().flush({});
        (await vi.waitFor(() => http.expectOne(api + '/header-summary'))).flush(
          { retriable: true, operation_id: 'RETURN-FAILED' },
          { status: 503, statusText: 'Unavailable' },
        );
        await vi.waitFor(() => expect(router.currentNavigation()).toBeNull());
        await harness.fixture.whenStable();
        await vi.waitFor(() => {
          harness.detectChanges();
          TestBed.tick();
          expect(harness.routeNativeElement!.textContent).toContain('Applicant details updated.');
          const returnLink = harness.routeNativeElement!.querySelector('#account-editor-return');
          expect(returnLink).not.toBeNull();
          expect(document.activeElement).toBe(outsideFocus ? outside : returnLink);
        });
        expect(harness.routeNativeElement!.querySelector('form')).toBeNull();
        http.expectNone((request) => request.method === 'PATCH');
      } finally {
        outside.remove();
      }
    },
  );
  it.each([409, 503])(
    'retains edits, version and focus after recoverable %s, including empty completion',
    async (status) => {
      await open();
      enter('first_names', 'Retained');
      save();
      const outside = document.createElement('button');
      document.body.append(outside);
      outside.focus();
      outside.remove();
      patch().flush({ retriable: true, operation_id: 'SAVE-FAILED' }, { status, statusText: 'Rejected' });
      harness.detectChanges();
      TestBed.tick();
      expect(harness.routeNativeElement!.textContent).toContain('SAVE-FAILED');
      expect(document.activeElement).toBe(harness.routeNativeElement!.querySelector('#applicant-change-error'));
      expect(
        harness.routeNativeElement!.querySelector<HTMLInputElement>(
          '#create_casefile_applicant_individual_first_names',
        )!.value,
      ).toBe('Retained');
      save();
      const retry = patch();
      expect(retry.request.headers.get('If-Match')).toBe('"original"');
      retry.flush({ retriable: true }, { status: 503, statusText: 'Unavailable' });
    },
  );
  it.each([409, 403, 500])('uses the real shared terminal %s page without a dirty prompt', async (status) => {
    await open();
    enter('first_names', 'Retained');
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    save();
    const end = firstValueFrom(router.events.pipe(filter((event) => event instanceof NavigationEnd)));
    patch().flush({ retriable: false, operation_id: 'TERMINAL' }, { status, statusText: 'Rejected' });
    await end;
    harness.detectChanges();
    expect(router.url).toContain('/error/');
    expect(harness.routeNativeElement!.querySelector('form')).toBeNull();
    expect(harness.routeNativeElement!.querySelector('h1')).not.toBeNull();
    expect(confirm).not.toHaveBeenCalled();
  });
  it('waits for a pending Save without cancelling it before continuing the chosen departure', async () => {
    await open();
    enter('first_names', 'Saved');
    save();
    const request = patch();
    const checking = firstValueFrom(router.events.pipe(filter((event) => event instanceof GuardsCheckStart)));
    const leaving = router.navigateByUrl('/destination');
    await checking;
    TestBed.tick();
    expect(destination.observers).toHaveLength(0);
    expect(request.cancelled).toBe(false);
    request.flush({});
    await vi.waitFor(() => expect(destination.observers).toHaveLength(1));
    destination.next(true);
    destination.complete();
    expect(await leaving).toBe(true);
    expect(router.url).toBe('/destination');
  });
  it('retains dirty Cancel and beforeunload protection with the exact warning', async () => {
    await open();
    enter('first_names', 'Retained');
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    const unload = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(unload);
    expect(unload.defaultPrevented).toBe(true);
    expect(await router.navigateByUrl('/destination')).toBe(false);
    expect(confirm).toHaveBeenCalledWith(
      'WARNING: Are you sure you want to leave this page? Any information you entered will be lost.',
    );
    expect(harness.routeNativeElement!.querySelector('form')).not.toBeNull();
  });
  it('drops the saved Applicant alias ID when the same name is entered in a new row', async () => {
    await open({ ...details, aliases: [{ aliasId: 17, sequence: 4, forenames: 'First', surname: 'EXAMPLE' }] });
    const checkbox = harness.routeNativeElement!.querySelector<HTMLInputElement>(
      '#create_casefile_applicant_individual_add_aliases',
    )!;
    checkbox.click();
    harness.detectChanges();
    expect(
      harness.routeNativeElement!.querySelector('#create_casefile_applicant_individual_alias_first_names_0'),
    ).toBeNull();
    checkbox.click();
    harness.detectChanges();
    enter('alias_first_names_0', 'First');
    enter('alias_last_name_0', 'EXAMPLE');
    save();
    const request = patch();
    expect(request.request.body.applicantDetails.aliases).toStrictEqual([
      { sequence: 1, forenames: 'First', surname: 'EXAMPLE' },
    ]);
    request.flush({ retriable: true }, { status: 503, statusText: 'Unavailable' });
  });

  it('omits withheld banking while keeping the rest of the editor editable', async () => {
    await open({ ...details, bank: null });
    expect(harness.routeNativeElement!.textContent).toContain(
      'You do not have permission to view bank details on this account',
    );
    save();
    const request = patch();
    expect(request.request.body.applicantDetails).not.toHaveProperty('bank');
    request.flush({ retriable: true }, { status: 503, statusText: 'Unavailable' });
  });
  it.each(['main', 'thirdParty'])('requires reselection for unavailable %s country before any save', async (group) => {
    const source = structuredClone(details);
    if (group === 'main') source.address!.countryId = 999;
    else source.thirdParty!.address!.countryId = 999;
    await open(source);
    enter('first_names', 'Changed only the name');
    save();
    http.expectNone((request) => request.method === 'PATCH');
    expect(harness.routeNativeElement!.textContent).toContain('Select a country');
  });
  it('opens the organisation form with no individual-only controls and omits those groups', async () => {
    await open({
      ...details,
      kind: 'organisation',
      name: { organisationName: 'SYNTHETIC ORG' },
      foreignAuthorityReference: 'SYNTHETIC01',
    });
    expect(harness.routeNativeElement!.querySelector('#create_casefile_applicant_individual_first_names')).toBeNull();
    const unload = () => window.dispatchEvent(new Event('beforeunload', { cancelable: true }));
    expect(unload()).toBe(true);
    enter('name', 'UPDATED ORG', 'organisation');
    expect(unload()).toBe(false);
    save();
    expect(unload()).toBe(false);
    const request = patch();
    for (const key of ['aliases', 'dateOfBirth', 'thirdParty', 'restricted', 'restrictionReason'])
      expect(request.request.body.applicantDetails).not.toHaveProperty(key);
    request.flush({ retriable: true }, { status: 503, statusText: 'Unavailable' });
    expect(unload()).toBe(false);
  });
  it('cancels old setup reads at navigation start and resumes with its resolved Header after rejection', async () => {
    await start();
    const old = getDetails();
    const oldCountries = http.expectOne((request) => request.url === '/opal-maintenance-service/countries');
    const leaving = router.navigateByUrl('/destination');
    await vi.waitFor(() => expect(destination.observers).toHaveLength(1));
    expect(old.cancelled).toBe(true);
    expect(oldCountries.cancelled).toBe(true);
    destination.next(false);
    destination.complete();
    expect(await leaving).toBe(false);
    finishDetails();
    finishCountries();
    harness.detectChanges();
    expect(harness.routeNativeElement!.querySelector('form')).not.toBeNull();
    http.expectNone(api + '/header-summary');
  });
  it.each(['third-party-details', 'restrictions', 'unknown-section'])(
    'falls back to the organisation heading for inapplicable fragment %s',
    async (fragment) => {
      await open(
        {
          ...details,
          kind: 'organisation',
          name: { organisationName: 'SYNTHETIC ORG' },
          foreignAuthorityReference: 'SYNTHETIC01',
        },
        fragment,
      );
      expect(document.activeElement).toBe(harness.routeNativeElement!.querySelector('h1'));
      expect(harness.routeNativeElement!.querySelector('h1')?.textContent?.trim()).toBe('Applicant details');
    },
  );
  it('replaces the old personal and bank form before a reused route can show another account', async () => {
    await open();
    const oldForm = harness.routeNativeElement!.querySelector('form');
    const id = header.applicantAccountId + 1;
    const nextHeader = {
      ...header,
      applicantAccountId: id,
      respondentAccountId: header.respondentAccountId + 1,
      applicantAccountPartyId: header.applicantAccountPartyId + 1,
      partyId: header.partyId + 1,
      accountNumber: 'SYNTHETIC-NEXT',
      name: { forenames: 'Next', surname: 'ACCOUNT' },
    };
    const nextDetails = {
      ...details,
      applicantAccountId: id,
      respondentAccountId: nextHeader.respondentAccountId,
      applicantAccountPartyId: nextHeader.applicantAccountPartyId,
      partyId: nextHeader.partyId,
      name: nextHeader.name,
      bank: { ...details.bank!, accountNumber: '00009999' },
    };
    const path = `/cases/account/applicant/${id}`;
    const nextApi = `/opal-maintenance-service/applicant-accounts/${id}`;
    const navigation = router.navigateByUrl(path + '/applicant/change#bank-details');
    (await vi.waitFor(() => http.expectOne(nextApi + '/header-summary'))).flush(nextHeader);
    await navigation;
    harness.detectChanges();
    expect(harness.routeNativeElement!.querySelector('form')).toBeNull();
    expect(harness.routeNativeElement!.textContent).toContain('Loading Applicant details');
    http.expectOne(nextApi).flush(nextDetails, { headers: { ETag: '"next"' } });
    http.expectNone((request) => request.url === '/opal-maintenance-service/countries');
    harness.detectChanges();
    TestBed.tick();
    expect(harness.routeNativeElement!.querySelector('form')).not.toBe(oldForm);
    expect(
      harness.routeNativeElement!.querySelector<HTMLInputElement>('#create_casefile_applicant_individual_first_names')!
        .value,
    ).toBe('Next');
    expect(
      harness.routeNativeElement!.querySelector<HTMLInputElement>(
        '#create_casefile_applicant_individual_uk_bank_account_number',
      )!.value,
    ).toBe('00009999');
    harness.routeNativeElement!.querySelector<HTMLAnchorElement>('#cancelApplicantDetails a')!.click();
    (await vi.waitFor(() => http.expectOne(nextApi + '/header-summary'))).flush(nextHeader);
    await vi.waitFor(() => {
      harness.detectChanges();
      expect(router.url).toBe(path + '/details#applicant');
    });
    (
      await vi.waitFor(() => {
        harness.detectChanges();
        return http.expectOne(nextApi);
      })
    ).flush(nextDetails);
  });
});
