import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Component, inject } from '@angular/core';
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
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PERMISSIONS } from '@app/constants/permissions.constant';
import { RESPONDENT_ACCOUNT_HEADER_MOCK as header } from '../../../../../services/opal-maintenance-service/mocks/opal-maintenance-respondent-account.mock';
import { RESPONDENT_EDIT_PARTY_MOCK as party } from '../../../../../services/opal-maintenance-service/mocks/opal-maintenance-respondent-edit.mock';
import { casesAccountDetailsRoutes } from '../../../routing/cases-account-details.routes';

@Component({ template: '<h1>Destination</h1>' })
class DestinationPage {}

describe('Respondent Change routed editor', () => {
  const root = `/cases/account/respondent/${header.respondentAccountId}`;
  const api = `/opal-maintenance-service/respondent-accounts/${header.respondentAccountId}`;
  let http: HttpTestingController;
  let router: Router;
  let harness: RouterTestingHarness;
  let destinationGuard: Subject<boolean>;

  afterEach(() => vi.restoreAllMocks());

  beforeEach(async () => {
    destinationGuard = new Subject<boolean>();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          ...casesAccountDetailsRoutes,
          ...commonRouting,
          { path: 'destination', component: DestinationPage, canActivate: [() => destinationGuard] },
          {
            path: 'redirecting',
            component: DestinationPage,
            canActivate: [() => inject(Router).parseUrl('/error/permission-denied')],
          },
        ]),
        provideHttpClient(withInterceptors([httpErrorInterceptor])),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: { checkAuthenticated: () => of(true) } },
        { provide: OpalUserService, useValue: { getLoggedInUserState: () => of({ status: 'active' }) } },
        { provide: AppInsightsService, useValue: { logException: vi.fn() } },
      ],
    });
    const global = TestBed.inject(GlobalStore);
    const user = structuredClone(OPAL_USER_STATE_MOCK);
    user.business_unit_users[0].business_unit_id = header.businessUnitId;
    user.business_unit_users[0].permissions = ['search-and-view-accounts', 'account-maintenance'].map((permission) => ({
      permission_id: PERMISSIONS[permission as keyof typeof PERMISSIONS],
      permission_name: permission,
    }));
    global.setUserState(user);
    global.setFeatureFlags({ 'release-1c-rm-account-details': true });
    http = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    harness = await RouterTestingHarness.create();
  });

  async function open(fragment = 'party-details', response = party) {
    const nav = harness.navigateByUrl(root + '/respondent/change#' + fragment);
    (await vi.waitFor(() => http.expectOne(api + '/header-summary'))).flush(header);
    await nav;
    http.expectOne(api + '/respondent-account-party').flush(response, { headers: { ETag: '"original"' } });
    http
      .expectOne((req) => req.url === '/opal-maintenance-service/countries')
      .flush({ count: 1, refData: [{ country_id: 1, country_name: 'Poland', active: true }] });
    harness.detectChanges();
    TestBed.tick();
  }

  function enter(name: string, value: string): HTMLInputElement {
    const field = harness.routeNativeElement!.querySelector<HTMLInputElement>(
      '#create_casefile_respondent_details_' + name,
    )!;
    field.value = value;
    field.dispatchEvent(new Event('input', { bubbles: true }));
    harness.detectChanges();
    return field;
  }

  function submit(): void {
    harness
      .routeNativeElement!.querySelector('form')!
      .dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
    harness.detectChanges();
  }

  it.each(['party', 'countries'])(
    'mounts the loading announcement while %s is held, without a second Header',
    async (held) => {
      const navigation = harness.navigateByUrl(root + '/respondent/change#party-details');
      (await vi.waitFor(() => http.expectOne(api + '/header-summary'))).flush(header);
      await navigation;
      harness.detectChanges();
      const details = http.expectOne(api + '/respondent-account-party');
      const countries = http.expectOne((request) => request.url === '/opal-maintenance-service/countries');
      http.expectNone(api + '/header-summary');
      const finishDetails = () => details.flush(party, { headers: { ETag: '"original"' } });
      const finishCountries = () =>
        countries.flush({ count: 1, refData: [{ country_id: 1, country_name: 'Poland', active: true }] });
      if (held === 'party') finishCountries();
      else finishDetails();
      harness.detectChanges();
      expect(harness.routeNativeElement!.querySelector('output')?.textContent).toContain('Loading Respondent details');
      expect(harness.routeNativeElement!.querySelector('form')).toBeNull();
      if (held === 'party') finishDetails();
      else finishCountries();
      harness.detectChanges();
      expect(harness.routeNativeElement!.querySelector('form')).not.toBeNull();
      http.verify();
    },
  );

  it('retains the form on rejected Cancel and protects native unload with the required warning', async () => {
    await open('contact-details');
    enter('first_names', 'Retained');
    const beforeUnload = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(beforeUnload);
    expect(beforeUnload.defaultPrevented).toBe(true);
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    harness.routeNativeElement!.querySelector<HTMLAnchorElement>('#cancelRespondentDetails a')!.click();
    await vi.waitFor(() => expect(confirm).toHaveBeenCalledOnce());
    expect(confirm).toHaveBeenCalledWith(
      'WARNING: Are you sure you want to leave this page? Any information you entered will be lost.',
    );
    expect(router.url).toContain('/respondent/change#contact-details');
    expect(
      harness.routeNativeElement!.querySelector<HTMLInputElement>('#create_casefile_respondent_details_first_names')!
        .value,
    ).toBe('Retained');
    confirm.mockRestore();
    http.verify();
  });

  it('does not reload or reset edited values for a fragment-only navigation', async () => {
    await open();
    enter('first_names', 'Retained');
    await router.navigateByUrl(root + '/respondent/change#restrictions');
    harness.detectChanges();
    TestBed.tick();
    expect(
      harness.routeNativeElement!.querySelector<HTMLInputElement>('#create_casefile_respondent_details_first_names')!
        .value,
    ).toBe('Retained');
    http.expectNone(api + '/header-summary');
    http.verify();
  });

  it.each([false, true])(
    'keeps the saved result and restores Return focus only when focus fell back to the body: %s',
    async (outsideFocus) => {
      await open('not-a-section');
      enter('first_names', 'Saved');
      submit();
      const outside = document.createElement('button');
      document.body.append(outside);
      outside.focus();
      if (!outsideFocus) outside.remove();
      try {
        const put = http.expectOne(api + '/respondent-account-party');
        expect(put.request.headers.get('If-Match')).toBe('"original"');
        put.flush({ ...party, name: { ...party.name, forenames: 'Saved' } }, { headers: { ETag: '"saved"' } });
        (await vi.waitFor(() => http.expectOne(api + '/header-summary'))).flush(
          { retriable: true, operation_id: 'RETURN-READ' },
          { status: 503, statusText: 'Unavailable' },
        );
        await vi.waitFor(() => expect(router.currentNavigation()).toBeNull());
        await harness.fixture.whenStable();
        await vi.waitFor(() => {
          harness.detectChanges();
          TestBed.tick();
          expect(harness.routeNativeElement!.textContent).toContain('Respondent details updated.');
          const returnLink = harness.routeNativeElement!.querySelector('#account-editor-return');
          expect(returnLink).not.toBeNull();
          expect(document.activeElement).toBe(outsideFocus ? outside : returnLink);
        });
        expect(harness.routeNativeElement!.querySelector('form')).toBeNull();
        expect(TestBed.inject(GlobalStore).bannerError().operationId).toBe('RETURN-READ');
        http.expectNone((req) => req.method === 'PUT');
        http.verify();
      } finally {
        outside.remove();
      }
    },
  );

  it('confirms the successful PUT without a response ETag and validates freshly read details', async () => {
    await open();
    enter('first_names', 'Saved');
    submit();
    const changed = { ...party, name: { ...party.name, forenames: 'Saved' } };
    http.expectOne(api + '/respondent-account-party').flush(changed);
    (await vi.waitFor(() => http.expectOne(api + '/header-summary'))).flush(
      { ...header, name: changed.name },
      { headers: { ETag: '"saved"' } },
    );
    (await vi.waitFor(() => http.expectOne(api + '/respondent-account-party'))).flush(changed, {
      headers: { ETag: '"saved"' },
    });
    await vi.waitFor(() => {
      harness.detectChanges();
      expect(router.url).toBe(root + '/details#respondent');
      expect(harness.routeNativeElement!.textContent).toContain('Respondent details updated.');
      expect(harness.routeNativeElement!.textContent).toContain('Saved');
    });
    expect(harness.routeNativeElement!.querySelector('form')).toBeNull();
    http.expectNone((request) => request.method === 'PUT');
    http.verify();
  });

  it('expires a saved receipt when leaving the failed return for an unrelated page', async () => {
    await open();
    enter('first_names', 'Saved');
    submit();
    const changed = { ...party, name: { ...party.name, forenames: 'Saved' } };
    http.expectOne(api + '/respondent-account-party').flush(changed, { headers: { ETag: '"saved"' } });
    (await vi.waitFor(() => http.expectOne(api + '/header-summary'))).flush(
      { retriable: true, operation_id: 'RETURN-READ' },
      { status: 503, statusText: 'Unavailable' },
    );
    await vi.waitFor(() => {
      harness.detectChanges();
      expect(harness.routeNativeElement!.textContent).toContain('Respondent details updated.');
    });
    const guardSubscribed = vi.spyOn(destinationGuard, 'subscribe');
    const departure = harness.navigateByUrl('/destination');
    await vi.waitFor(() => expect(guardSubscribed).toHaveBeenCalled());
    destinationGuard.next(true);
    destinationGuard.complete();
    await departure;
    harness.detectChanges();
    expect(harness.routeNativeElement!.textContent).toContain('Destination');
    const reopening = harness.navigateByUrl(root + '/details#respondent');
    (await vi.waitFor(() => http.expectOne(api + '/header-summary'))).flush({ ...header, name: changed.name });
    await reopening;
    harness.detectChanges();
    TestBed.tick();
    (await vi.waitFor(() => http.expectOne(api + '/respondent-account-party'))).flush(changed, {
      headers: { ETag: '"saved"' },
    });
    harness.detectChanges();
    TestBed.tick();
    expect(harness.routeNativeElement!.textContent).not.toContain('Respondent details updated.');
    http.verify();
  });

  it.each([409, 403, 500])('uses the actual shared terminal %s page without an unsaved prompt', async (status) => {
    await open();
    enter('first_names', 'Discarded');
    const confirm = vi.spyOn(window, 'confirm');
    const settled = firstValueFrom(router.events.pipe(filter((event) => event instanceof NavigationEnd)));
    submit();
    http
      .expectOne(api + '/respondent-account-party')
      .flush({ retriable: false, operation_id: 'TERMINAL' }, { status, statusText: 'Rejected' });
    await settled;
    harness.detectChanges();
    expect(router.url).toContain('/error/');
    expect(harness.routeNativeElement!.querySelector('h1')).not.toBeNull();
    expect(harness.routeNativeElement!.querySelector('form')).toBeNull();
    expect(confirm).not.toHaveBeenCalled();
    confirm.mockRestore();
    http.verify();
  });
  it('renders a safe Cancel after an incomplete editable response, and clean unload needs no warning', async () => {
    await open('party-details', { ...party, address: null });
    expect(harness.routeNativeElement!.querySelector('form')).toBeNull();
    expect(harness.routeNativeElement!.textContent).toContain('There was a problem');
    expect(harness.routeNativeElement!.querySelector('h1')!.textContent).toBe('Respondent details');
    expect(harness.routeNativeElement!.querySelector('a')!.getAttribute('href')).toBe(root + '/details#respondent');
    const event = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(false);
    http.verify();
  });

  it('moves focus to another requested section without resetting edited values', async () => {
    await open('employment-details');
    const title = enter('first_names', 'Retained');
    title.focus();
    await router.navigateByUrl(root + '/respondent/change#contact-details');
    harness.detectChanges();
    TestBed.tick();
    expect(document.activeElement?.textContent).toContain('Contact details');
    expect(title.value).toBe('Retained');
    http.verify();
  });

  it('does not steal focus from a control outside the editor when its data finishes loading', async () => {
    const outside = document.createElement('button');
    outside.textContent = 'Outside navigation';
    document.body.append(outside);
    outside.focus();
    await open();
    expect(document.activeElement).toBe(outside);
    outside.remove();
    http.verify();
  });
  it('does not let a late successful save replace another navigation that is still being decided', async () => {
    await open();
    enter('first_names', 'Saved');
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
    submit();
    const put = http.expectOne(api + '/respondent-account-party');
    const checking = firstValueFrom(router.events.pipe(filter((event) => event instanceof GuardsCheckStart)));
    const departure = router.navigateByUrl('/destination');
    await checking;
    TestBed.tick();
    expect(destinationGuard.observers).toHaveLength(0);
    expect(confirm).not.toHaveBeenCalled();
    expect(put.cancelled).toBe(false);
    put.flush(party, { headers: { ETag: '"saved"' } });
    await vi.waitFor(() => expect(destinationGuard.observers).toHaveLength(1));
    harness.detectChanges();
    http.expectNone(api + '/header-summary');
    destinationGuard.next(false);
    destinationGuard.complete();
    expect(await departure).toBe(false);
    harness.detectChanges();
    expect(harness.routeNativeElement!.textContent).toContain('Respondent details updated.');
    expect(harness.routeNativeElement!.querySelector('form')).toBeNull();
    expect(harness.routeNativeElement!.querySelector('a')!.getAttribute('href')).toBe(root + '/details#respondent');
    confirm.mockRestore();
    http.verify();
  });

  it.each([false, true])('waits for Save before continuing the chosen departure, edited: %s', async (edited) => {
    await open();
    if (edited) enter('first_names', 'Saved');
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    submit();
    const put = http.expectOne(api + '/respondent-account-party');
    const checking = firstValueFrom(router.events.pipe(filter((event) => event instanceof GuardsCheckStart)));
    const departure = router.navigateByUrl('/destination');
    await checking;
    TestBed.tick();
    expect(destinationGuard.observers).toHaveLength(0);
    expect(put.cancelled).toBe(false);
    put.flush(party);
    await vi.waitFor(() => expect(destinationGuard.observers).toHaveLength(1));
    destinationGuard.next(true);
    destinationGuard.complete();
    expect(await departure).toBe(true);
    expect(router.url).toBe('/destination');
    expect(confirm).not.toHaveBeenCalled();
    http.expectNone((request) => request.method === 'PUT');
    confirm.mockRestore();
    http.verify();
  });

  it.each([false, true])('asks whether to discard only after a recoverable Save failure: %s', async (discard) => {
    await open();
    enter('first_names', 'Retained');
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(discard);
    submit();
    const put = http.expectOne(api + '/respondent-account-party');
    const checking = firstValueFrom(router.events.pipe(filter((event) => event instanceof GuardsCheckStart)));
    const departure = router.navigateByUrl('/destination');
    await checking;
    TestBed.tick();
    expect(confirm).not.toHaveBeenCalled();
    expect(destinationGuard.observers).toHaveLength(0);
    expect(put.cancelled).toBe(false);
    put.flush({ retriable: true, operation_id: 'SAVE-FAILED' }, { status: 503, statusText: 'Unavailable' });
    await vi.waitFor(() => expect(confirm).toHaveBeenCalledOnce());
    if (discard) {
      await vi.waitFor(() => expect(destinationGuard.observers).toHaveLength(1));
      destinationGuard.next(true);
      destinationGuard.complete();
    }
    expect(await departure).toBe(discard);
    harness.detectChanges();
    TestBed.tick();
    if (!discard) {
      expect(router.url).toContain('/respondent/change');
      expect(harness.routeNativeElement!.textContent).toContain('SAVE-FAILED');
      expect(
        harness.routeNativeElement!.querySelector<HTMLInputElement>('#create_casefile_respondent_details_first_names')!
          .value,
      ).toBe('Retained');
    }
    http.expectNone((request) => request.method === 'PUT');
    confirm.mockRestore();
    http.verify();
  });

  it.each([409, 403, 500])('lets terminal Save %s finish while departure is waiting', async (status) => {
    await open();
    enter('first_names', 'Discarded');
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
    submit();
    const put = http.expectOne(api + '/respondent-account-party');
    const checking = firstValueFrom(router.events.pipe(filter((event) => event instanceof GuardsCheckStart)));
    const departure = router.navigateByUrl('/destination');
    await checking;
    TestBed.tick();
    expect(destinationGuard.observers).toHaveLength(0);
    expect(put.cancelled).toBe(false);
    const settled = firstValueFrom(router.events.pipe(filter((event) => event instanceof NavigationEnd)));
    put.flush({ retriable: false, operation_id: 'TERMINAL-SAVE' }, { status, statusText: 'Rejected' });
    expect(await departure).toBe(false);
    await settled;
    harness.detectChanges();
    expect(router.url).toContain('/error/');
    expect(harness.routeNativeElement!.querySelector('h1')).not.toBeNull();
    expect(harness.routeNativeElement!.querySelector('form')).toBeNull();
    expect(confirm).not.toHaveBeenCalled();
    http.expectNone((request) => request.method === 'PUT');
    confirm.mockRestore();
    http.verify();
  });

  it.each(['body', 'save button', 'outside'] as const)(
    'moves focus to the failed Save banner unless the user moved outside the form: %s',
    async (pendingFocus) => {
      await open();
      enter('first_names', 'Retained');
      const button = harness.routeNativeElement!.querySelector<HTMLButtonElement>('#returnToCaseDetails')!;
      button.focus();
      submit();
      const outside = document.createElement('button');
      document.body.append(outside);
      try {
        if (pendingFocus !== 'save button') outside.focus();
        if (pendingFocus === 'body') outside.remove();
        const expectedPendingFocus = { body: document.body, 'save button': button, outside }[pendingFocus];
        expect(document.activeElement).toBe(expectedPendingFocus);

        http
          .expectOne(api + '/respondent-account-party')
          .flush({ retriable: true, operation_id: 'SAVE-FAILED' }, { status: 503, statusText: 'Unavailable' });
        harness.detectChanges();
        TestBed.tick();
        const banner = harness.routeNativeElement!.querySelector('#respondent-change-error');
        expect(banner?.textContent).toContain('SAVE-FAILED');
        expect(document.activeElement).toBe(pendingFocus === 'outside' ? outside : banner);
      } finally {
        outside.remove();
      }
      http.verify();
    },
  );

  it('protects ordinary dirty navigation to an error URL rather than treating it as a terminal save', async () => {
    await open();
    enter('first_names', 'Retained');
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    expect(await router.navigateByUrl('/error/permission-denied')).toBe(false);
    expect(confirm).toHaveBeenCalledOnce();
    expect(harness.routeNativeElement!.querySelector('form')).not.toBeNull();
    confirm.mockRestore();
    http.verify();
  });

  it('recreates the form for a different committed account and keeps Cancel on that account', async () => {
    await open();
    const oldForm = harness.routeNativeElement!.querySelector('form');
    const nextId = header.respondentAccountId + 1;
    const nextHeader = {
      ...header,
      respondentAccountId: nextId,
      respondentAccountPartyId: header.respondentAccountPartyId + 1,
      partyId: header.partyId + 1,
      name: { forenames: 'Next', surname: 'ACCOUNT' },
    };
    const nextParty = {
      ...party,
      respondentAccountId: nextId,
      respondentAccountPartyId: nextHeader.respondentAccountPartyId,
      partyId: nextHeader.partyId,
      name: nextHeader.name,
    };
    const nextApi = `/opal-maintenance-service/respondent-accounts/${nextId}`;
    const navigation = router.navigateByUrl(`/cases/account/respondent/${nextId}/respondent/change#party-details`);
    (await vi.waitFor(() => http.expectOne(nextApi + '/header-summary'))).flush(nextHeader);
    await navigation;
    harness.detectChanges();
    expect(harness.routeNativeElement!.querySelector('form')).toBeNull();
    http.expectOne(nextApi + '/respondent-account-party').flush(nextParty, { headers: { ETag: '"next"' } });
    harness.detectChanges();
    TestBed.tick();
    const nextForm = harness.routeNativeElement!.querySelector('form');
    expect(nextForm).not.toBe(oldForm);
    expect(
      harness.routeNativeElement!.querySelector<HTMLInputElement>('#create_casefile_respondent_details_first_names')!
        .value,
    ).toBe('Next');
    expect(harness.routeNativeElement!.querySelector('.govuk-caption-l')!.textContent).toContain('Next');
    harness.routeNativeElement!.querySelector<HTMLAnchorElement>('#cancelRespondentDetails a')!.click();
    (await vi.waitFor(() => http.expectOne(nextApi + '/header-summary'))).flush(nextHeader);
    await vi.waitFor(() => expect(router.url).toBe(`/cases/account/respondent/${nextId}/details#respondent`));
    http.expectOne(nextApi + '/respondent-account-party').flush(nextParty);
    http.verify();
  });
  it('cancels a superseded account read at navigation start and resumes it when departure is rejected', async () => {
    const navigation = harness.navigateByUrl(root + '/respondent/change#party-details');
    (await vi.waitFor(() => http.expectOne(api + '/header-summary'))).flush(header);
    await navigation;
    const oldRead = http.expectOne(api + '/respondent-account-party');
    http.expectOne((req) => req.url === '/opal-maintenance-service/countries');
    const departure = router.navigateByUrl('/destination');
    await vi.waitFor(() => expect(destinationGuard.observers).toHaveLength(1));
    expect(oldRead.cancelled).toBe(true);
    destinationGuard.next(false);
    destinationGuard.complete();
    expect(await departure).toBe(false);
    http.expectOne(api + '/respondent-account-party').flush(party, { headers: { ETag: '"original"' } });
    http
      .expectOne((req) => req.url === '/opal-maintenance-service/countries')
      .flush({ count: 1, refData: [{ country_id: 1, country_name: 'Poland', active: true }] });
    harness.detectChanges();
    expect(harness.routeNativeElement!.querySelector('form')).not.toBeNull();
    http.verify();
  });

  it('keeps interrupted setup recoverable after an unmatched route, including a skipped same-URL request', async () => {
    const nav = harness.navigateByUrl(root + '/respondent/change#party-details');
    (await vi.waitFor(() => http.expectOne(api + '/header-summary'))).flush(header);
    await nav;
    const old = http.expectOne(api + '/respondent-account-party');
    http.expectOne((req) => req.url === '/opal-maintenance-service/countries');
    await expect(router.navigateByUrl('/missing-editor-destination')).rejects.toThrow();
    expect(old.cancelled).toBe(true);
    http.expectOne(api + '/respondent-account-party').flush(party, { headers: { ETag: '"original"' } });
    http
      .expectOne((req) => req.url === '/opal-maintenance-service/countries')
      .flush({ count: 1, refData: [{ country_id: 1, country_name: 'Poland', active: true }] });
    harness.detectChanges();
    expect(await router.navigateByUrl(root + '/respondent/change#party-details')).toBe(false);
    expect(harness.routeNativeElement!.querySelector('form')).not.toBeNull();
    http.verify();
  });

  it('does not resume a superseded read while a replacement navigation completes', async () => {
    const nav = harness.navigateByUrl(root + '/respondent/change#party-details');
    (await vi.waitFor(() => http.expectOne(api + '/header-summary'))).flush(header);
    await nav;
    const old = http.expectOne(api + '/respondent-account-party');
    http.expectOne((req) => req.url === '/opal-maintenance-service/countries');
    const departure = router.navigateByUrl('/destination');
    await vi.waitFor(() => expect(destinationGuard.observers).toHaveLength(1));
    expect(await router.navigateByUrl('/error/permission-denied')).toBe(true);
    expect(await departure).toBe(false);
    expect(old.cancelled).toBe(true);
    http.expectNone(api + '/header-summary');
    http.verify();
  });

  it('does not restart a cancelled setup while a permission redirect is completing', async () => {
    const nav = harness.navigateByUrl(root + '/respondent/change#party-details');
    (await vi.waitFor(() => http.expectOne(api + '/header-summary'))).flush(header);
    await nav;
    const old = http.expectOne(api + '/respondent-account-party');
    http.expectOne((req) => req.url === '/opal-maintenance-service/countries');
    expect(await router.navigateByUrl('/redirecting')).toBe(true);
    expect(router.url).toBe('/error/permission-denied');
    expect(old.cancelled).toBe(true);
    http.expectNone(api + '/header-summary');
    http.verify();
  });
  it('also aborts the pending Countries request when a setup navigation is superseded', async () => {
    const nav = harness.navigateByUrl(root + '/respondent/change#party-details');
    (await vi.waitFor(() => http.expectOne(api + '/header-summary'))).flush(header);
    await nav;
    http.expectOne(api + '/respondent-account-party').flush(party, { headers: { ETag: '"original"' } });
    const countries = http.expectOne((req) => req.url === '/opal-maintenance-service/countries');
    const departure = router.navigateByUrl('/destination');
    await vi.waitFor(() => expect(destinationGuard.observers).toHaveLength(1));
    expect(countries.cancelled).toBe(true);
    destinationGuard.next(true);
    destinationGuard.complete();
    expect(await departure).toBe(true);
    http.verify();
  });
});
