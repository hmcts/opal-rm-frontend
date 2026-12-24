import { CasesAccountNoteAddComponent } from '../../components/cases-account-note-add/cases-account-note-add.component';
import { CasesAccountApplicantDetailsComponent } from '../cases-account-applicant-details.component';
import { By } from '@angular/platform-browser';
import { Location } from '@angular/common';
import { APPLICANT_EDIT_DETAILS_MOCK as editDetails } from '../../../../services/opal-maintenance-service/mocks/opal-maintenance-applicant-edit.mock';
import { APPLICANT_EDIT_COUNTRIES_MOCK as editCountries } from '../../../../services/opal-maintenance-service/mocks/opal-maintenance-applicant-edit-countries.mock';
import { APPLICANT_ACCOUNT_DETAILS_MOCK as fullDetails } from '../../../../services/opal-maintenance-service/mocks/opal-maintenance-applicant-details.mock';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideLocationMocks } from '@angular/common/testing';
import { Component, provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, NavigationEnd, provideRouter, Router, withRouterConfig } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { contentDigestInterceptor } from '@hmcts/opal-frontend-common/interceptors/content-digest';
import { httpErrorInterceptor } from '@hmcts/opal-frontend-common/interceptors/http-error';
import { httpRetryInterceptor } from '@hmcts/opal-frontend-common/interceptors/http-retry';
import { AppInsightsService } from '@hmcts/opal-frontend-common/services/app-insights-service';
import { AuthService } from '@hmcts/opal-frontend-common/services/auth-service';
import { OpalUserService } from '@hmcts/opal-frontend-common/services/opal-user-service';
import { OPAL_USER_STATE_MOCK } from '@hmcts/opal-frontend-common/services/opal-user-service/mocks';
import { GlobalStore } from '@hmcts/opal-frontend-common/stores/global';
import { filter, firstValueFrom, of, Subject } from 'rxjs';
import type { AccountEditorRouteLoad } from '../../interfaces/account-editor-route-load.interface';
import type { AccountNoteAddEntry } from '../../interfaces/account-note-add-entry.interface';
import type { AccountNoteHeader } from '../../interfaces/account-note-config.interface';
import { AccountDetailsReadService } from '../../services/account-details-read.service';
import { casesAccountDetailsRoutes } from '../../routing/cases-account-details.routes';
import {
  APPLICANT_ACCOUNT_AT_A_GLANCE_MOCK as summary,
  APPLICANT_ACCOUNT_HEADER_MOCK as header,
} from '../../../../services/opal-maintenance-service/mocks/opal-maintenance-applicant-account.mock';

@Component({ selector: 'app-test-error', template: '<h1>Error</h1>' })
class ErrorPage {}

describe('Applicant account navigation and display', () => {
  const root = '/opal-maintenance-service/applicant-accounts/11749';
  const account = '/cases/account/applicant/11749';
  const details = account + '/details';

  async function navigate(
    url: string,
    options: {
      enabled?: boolean;
      notes?: number;
      search?: boolean;
      unit?: number;
      preload?: (http: HttpTestingController) => Promise<void> | void;
      loadPermissionDenied?: () => Promise<typeof ErrorPage>;
    } = {},
  ) {
    const user = structuredClone(OPAL_USER_STATE_MOCK);
    user.status = 'active';
    const baseUnit = user.business_unit_users[0];
    user.business_unit_users = [
      {
        ...baseUnit,
        business_unit_id: 44,
        permissions:
          options.search === false ? [] : [{ permission_id: 6, permission_name: 'Search and view accounts' }],
      },
      {
        ...baseUnit,
        business_unit_id: options.unit ?? 44,
        permissions: [{ permission_id: 7, permission_name: 'Account Maintenance' }],
      },
    ];
    if (options.notes)
      user.business_unit_users.push({
        ...baseUnit,
        business_unit_id: options.notes,
        permissions: [{ permission_id: 32, permission_name: 'Notes' }],
      });
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        provideLocationMocks(),
        provideRouter(
          [
            ...casesAccountDetailsRoutes,
            { path: 'blocked', canActivate: [() => false], component: ErrorPage },
            { path: 'access-denied', component: ErrorPage },
            { path: 'error/internal-server', component: ErrorPage },
            {
              path: 'error/permission-denied',
              loadComponent: options.loadPermissionDenied ?? (() => Promise.resolve(ErrorPage)),
            },
          ],
          withRouterConfig({ canceledNavigationResolution: 'computed' }),
        ),
        provideHttpClient(withInterceptors([httpErrorInterceptor, contentDigestInterceptor, httpRetryInterceptor])),
        provideHttpClientTesting(),
        { provide: AppInsightsService, useValue: { logException: vi.fn() } },
        { provide: AuthService, useValue: { checkAuthenticated: () => of(true) } },
        { provide: OpalUserService, useValue: { getLoggedInUserState: () => of(user) } },
      ],
    });
    const global = TestBed.inject(GlobalStore);
    global.setFeatureFlags({ 'release-1c-rm-account-details': options.enabled !== false });
    global.setUserState(user);
    const harness = await RouterTestingHarness.create();
    const http = TestBed.inject(HttpTestingController);
    const router = TestBed.inject(Router);
    if (options.preload) {
      await navigateWithPreload(router, url, () => options.preload!(http));
      harness.detectChanges();
    } else {
      await harness.navigateByUrl(url);
    }
    return { harness, http, router };
  }

  async function navigateWithPreload(router: Router, url: string, preload: () => Promise<void> | void) {
    const navigation = router.navigateByUrl(url);
    await preload();
    await navigation;
    TestBed.tick();
  }

  function pendingHeader(http: HttpTestingController, path = root) {
    return vi.waitFor(() => http.expectOne(path + '/header-summary'));
  }

  async function enterOverview(http: HttpTestingController, summaryVersion = '"v1"') {
    (await pendingHeader(http)).flush(header, { headers: { ETag: '"v1"' } });
    (await vi.waitFor(() => http.expectOne(root + '/at-a-glance'))).flush(summary, {
      headers: { ETag: summaryVersion },
    });
  }

  function respond(http: HttpTestingController, summaryVersion = '"v1"') {
    http.expectOne(root + '/header-summary').flush(header, { headers: { ETag: '"v1"' } });
    http.expectOne(root + '/at-a-glance').flush(summary, { headers: { ETag: summaryVersion } });
    TestBed.tick();
  }

  it('renders live route content from the two mock HTTP responses', async () => {
    const { harness, http } = await navigate(details, {
      preload: async (http) => {
        const headerRead = await pendingHeader(http);
        http.expectNone(root + '/at-a-glance');
        headerRead.flush(header);
        const summaryRead = await vi.waitFor(() => http.expectOne(root + '/at-a-glance'));
        expect(TestBed.inject(Router).url).toBe(details);
        TestBed.tick();
        expect(document.querySelector('p[aria-hidden="true"]')?.textContent).toContain('Loading account details');
        summaryRead.flush(summary);
      },
    });
    const page = harness.routeNativeElement!;
    expect(page.querySelector('h1')?.textContent).toContain('Synthetic EXAMPLE');
    expect(page.querySelector('#applicant-account-payout')?.textContent).toContain('£0.00');
    expect(page.querySelector('a[href="/cases/account/respondent/11748/details"]')?.textContent).toContain('RM0011748');
    expect(page.textContent).toContain('29 February 2000');
    http.verify();
  });

  it.each([
    [account + '/note/add', { search: false }, '/error/permission-denied'],
    [account.replace('11749', 'invalid') + '/note/add', {}, '/error/internal-server'],
    [account.replace('11749', '9007199254740992') + '/note/add/permission-denied', {}, '/error/internal-server'],
    [details, { enabled: false }, '/access-denied'],
    [details, { search: false }, '/error/permission-denied'],
    [details.replace('11749', 'invalid'), {}, '/error/internal-server'],
    [details.replace('11749', '9007199254740992'), {}, '/error/internal-server'],
  ] as const)('does not issue an Applicant read for rejected entry %s', async (url, options, expected) => {
    const { http, router } = await navigate(url, options);
    expect(router.url).toBe(expected);
    http.verify();
  });

  it('keeps maintenance-only notes hidden and admits a notes-only owner', async () => {
    const { harness, http } = await navigate(details, { preload: (http) => enterOverview(http) });
    const page = harness.routeNativeElement!;
    const link = () => page.querySelector<HTMLAnchorElement>('#applicant-account-add-note');
    expect(link()).toBeNull();
    const global = TestBed.inject(GlobalStore);
    const user = structuredClone(global.userState());
    user.business_unit_users[1].permissions = [{ permission_id: 32, permission_name: 'Notes' }];
    global.setUserState(user);
    harness.detectChanges();
    expect(link()?.getAttribute('href')).toBe(account + '/note/add');
    http.verify();
  });

  it('renders an organisation and keeps note access hidden when account permissions are cleared', async () => {
    const name = { organisationName: 'Synthetic Agency' };
    const { harness, http } = await navigate(details, {
      preload: async (http) => {
        (await pendingHeader(http)).flush({
          ...header,
          name,
          kind: 'organisation',
          isCreditor: false,
          awaitingPayout: undefined,
        });
        (await vi.waitFor(() => http.expectOne(root + '/at-a-glance'))).flush({
          ...summary,
          applicant: { kind: 'organisation', name },
        });
      },
    });
    TestBed.inject(GlobalStore).setUserState({ ...OPAL_USER_STATE_MOCK, business_unit_users: [] });
    harness.detectChanges();
    const page = harness.routeNativeElement!;
    expect(page.querySelector('h1')?.textContent).toContain('Synthetic Agency');
    expect(page.querySelector('#applicant-card-heading')?.closest('section')?.textContent).toContain('No data');
    expect(page.querySelector('#applicant-account-add-note')).toBeNull();
    http.verify();
  });

  it('carries the active Applicant tab through note denial and history restoration', async () => {
    const { harness, http, router } = await navigate(details + '#applicant', {
      unit: 44,
      notes: 45,
      preload: async (http) => {
        (await pendingHeader(http)).flush(header);
        http.expectNone(root + '/at-a-glance');
      },
    });
    const page = harness.routeNativeElement!;
    const pendingDetails = http.expectOne(root);
    const navigation = firstValueFrom(router.events.pipe(filter((event) => event instanceof NavigationEnd)));
    page.querySelector<HTMLAnchorElement>('#applicant-account-add-note')!.click();
    expect(pendingDetails.cancelled).toBe(true);
    await navigation;
    harness.detectChanges();
    const denied = account + '/note/add/permission-denied';
    const back = () => harness.routeNativeElement?.querySelector('a')?.getAttribute('href');
    expect(router.url).toBe(denied);
    expect(back()).toBe(details + '#applicant');
    http.expectNone(root + '/header-summary');
    router.setUpLocationChangeListener();
    const location = TestBed.inject(Location);
    location.back();
    (await pendingHeader(http)).flush(header);
    await vi.waitFor(() => expect(router.url).toBe(details + '#applicant'));
    harness.detectChanges();
    http.expectOne(root).flush(fullDetails);
    location.forward();
    await vi.waitFor(() => expect(router.url).toBe(denied));
    harness.detectChanges();
    expect(back()).toBe(details + '#applicant');
    await navigateWithPreload(router, details, () => enterOverview(http));
    await router.navigateByUrl(denied, { state: { returnTab: 'applicant' }, info: { returnTab: 'invalid' } });
    harness.detectChanges();
    expect(back()).toBe(details);
    http.verify();
  });

  it.each([
    [{ ...header, isCreditor: false, awaitingPayout: undefined }, 'Ms Synthetic EXAMPLE'],
    [{ ...header, kind: 'organisation', name: { organisationName: 'Example Ltd' } }, 'Example Ltd'],
  ] as const)('prepares a note from one Header for case %#', async (body, displayName) => {
    const { harness, http } = await navigate(account + '/note/add', {
      notes: 44,
      preload: async (http) => (await pendingHeader(http)).flush(body, { headers: { ETag: '"7"' } }),
    });
    const route = harness
      .routeDebugElement!.query(By.directive(CasesAccountNoteAddComponent))
      .injector.get(ActivatedRoute);
    const load: AccountEditorRouteLoad<AccountNoteHeader, AccountNoteAddEntry> = route.snapshot.data['accountNoteAdd'];
    expect(await firstValueFrom(load.reads(false))).toEqual({
      status: 'ready',
      entry: {
        accountId: 11749,
        recordType: 'applicant account',
        businessUnitId: 44,
        etag: '"7"',
        accountNumber: body.accountNumber,
        displayName,
        returnTab: undefined,
      },
    });
    http.verify();
  });

  it('opens a fresh empty note using only the owning Header', async () => {
    const { harness, http } = await navigate(account + '/note/add', {
      notes: 44,
      preload: async (http) => {
        (await pendingHeader(http)).flush(header, { headers: { ETag: '"7"' } });
      },
    });
    expect(harness.routeNativeElement?.querySelector('textarea')?.value).toBe('');
    expect(harness.routeNativeElement?.querySelector('#cancel-note')?.getAttribute('href')).toBe(details);
    expect(harness.routeNativeElement?.textContent).toContain(header.accountNumber);
    expect(document.title).toBe('OPAL - Add account note');
    http.verify();
  });
  it('shows the note permission decision against the returned owning unit', async () => {
    const { harness, http, router } = await navigate(account + '/note/add', {
      notes: 45,
      preload: async (http) => (await pendingHeader(http)).flush(header),
    });
    expect(router.url).toBe(account + '/note/add/permission-denied');
    const page = harness.routeNativeElement!;
    expect(page.querySelector('h1')?.textContent).toContain('You do not have permission for this');
    expect(page.querySelector('a')?.textContent).toContain('Go back');
    expect(page.querySelector('a')?.getAttribute('href')).toBe(details);
    expect(page.querySelector('textarea')).toBeNull();
    expect(page.textContent).not.toContain(header.accountNumber);
    http.verify();
  });
  it.each(['note/add', 'note/add/permission-denied'])('stops disabled %s before account reads', async (path) => {
    const { router, http } = await navigate(account + '/' + path, { enabled: false });
    expect(router.url).toBe('/access-denied');
    http.verify();
  });

  it.each(['header-summary', 'at-a-glance'])(
    'follows Permission Denied after a terminal %s response',
    async (resource) => {
      const { harness, http, router } = await navigate(details, {
        preload: async (http) => {
          const headerRead = await pendingHeader(http);
          http.expectNone(root + '/at-a-glance');
          if (resource === 'header-summary') {
            headerRead.flush({ retriable: false }, { status: 403, statusText: 'Forbidden' });
          } else {
            headerRead.flush(header);
            const summaryRead = await vi.waitFor(() => http.expectOne(root + '/at-a-glance'));
            summaryRead.flush({ retriable: false }, { status: 403, statusText: 'Forbidden' });
          }
        },
      });
      await harness.fixture.whenStable();
      harness.detectChanges();
      expect(router.url).toBe('/error/permission-denied');
      expect(harness.routeNativeElement?.querySelector('h1')?.textContent).toBe('Error');
      http.verify();
    },
  );

  it('keeps the shared banner when the Header transport retry is exhausted', async () => {
    const { http, router } = await navigate('/error/internal-server');
    const problem = { retriable: true, operation_id: 'synthetic-header-failure' };
    const unavailable = { status: 503, statusText: 'Service Unavailable' };
    await navigateWithPreload(router, details, async () => {
      (await pendingHeader(http)).flush(problem, unavailable);
      (await pendingHeader(http)).flush(problem, unavailable);
    });
    expect(router.url).toBe('/error/internal-server');
    expect(TestBed.inject(GlobalStore).bannerError().operationId).toBe(problem.operation_id);
    http.verify();
  });

  it('keeps the originating route and shows a shared banner for an invalid Header response', async () => {
    const { http, router } = await navigate('/error/internal-server');
    await navigateWithPreload(router, details, async () => {
      (await pendingHeader(http)).flush({});
    });
    expect(router.url).toBe('/error/internal-server');
    expect(TestBed.inject(GlobalStore).bannerError().error).toBe(true);
    http.expectNone(root + '/at-a-glance');
    http.verify();
  });

  it('announces the full tab load below navigation and resumes it after a rejected navigation', async () => {
    const { harness, http, router } = await navigate(details + '#applicant', {
      preload: async (http) => (await pendingHeader(http)).flush(header, { headers: { ETag: '"v1"' } }),
    });
    const pending = http.expectOne(root);
    const page = harness.routeNativeElement!;
    expect(page.textContent).toContain('Loading account details');
    const tabs = page.querySelector('#applicant-account-tabs')!;
    const announcement = page.querySelector('#applicant-account-loading')!;
    expect(tabs.compareDocumentPosition(announcement) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    await router.navigateByUrl('/blocked');
    harness.detectChanges();
    expect(pending.cancelled).toBe(true);
    http.expectOne(root).flush(fullDetails);
    harness.detectChanges();
    expect(router.url).toBe(details + '#applicant');
    expect(page.querySelector('#applicant-tab-party-details-heading')).not.toBeNull();
    expect(page.textContent).not.toContain('Loading account details');
    http.verify();
  });

  it('shows denied Change destinations while keeping the account readable with maintenance elsewhere', async () => {
    const { harness, http } = await navigate(details + '#applicant', {
      unit: 99,
      preload: async (http) => (await pendingHeader(http)).flush(header),
    });
    http.expectOne(root).flush(fullDetails);
    harness.detectChanges();
    const change = harness.routeNativeElement!.querySelector<HTMLAnchorElement>('#applicant-tab-party-details-change');
    expect(change?.getAttribute('href')).toBe(account + '/applicant/change/permission-denied');
    expect(harness.routeNativeElement!.textContent).toContain('Synthetic');
    http.verify();
  });

  it('opens the real Applicant editor and returns Cancel to the originating tab', async () => {
    const { harness, http, router } = await navigate(account + '/applicant/change#bank-details', {
      preload: async (http) => (await pendingHeader(http)).flush(header),
    });
    expect(router.url).toBe(account + '/applicant/change#bank-details');
    http.expectOne(root).flush(editDetails, { headers: { ETag: '"original"' } });
    http.expectOne((request) => request.url === '/opal-maintenance-service/countries').flush(editCountries);
    harness.detectChanges();
    TestBed.tick();
    expect(harness.routeNativeElement!.querySelector('h1')?.textContent).toContain('Applicant details');
    harness.routeNativeElement!.querySelector<HTMLAnchorElement>('#cancelApplicantDetails a')!.click();
    (await pendingHeader(http)).flush(header);
    await vi.waitFor(() => expect(router.url).toBe(details + '#applicant'));
    (
      await vi.waitFor(() => {
        harness.detectChanges();
        return http.expectOne(root);
      })
    ).flush(editDetails);
    harness.detectChanges();
    expect(harness.routeNativeElement!.querySelector('form')).toBeNull();
    http.verify();
  });

  it('selects and reloads At a glance on empty fragment entry and return from Applicant', async () => {
    const { harness, http, router } = await navigate(details + '#', { preload: enterOverview });
    const currentTab = () =>
      harness.routeNativeElement?.querySelector('#applicant-account-tabs [aria-current="page"]')?.textContent?.trim();
    expect(router.routerState.snapshot.root.fragment).toBe('');
    expect(currentTab()).toBe('At a glance');
    http.expectNone(root);

    await harness.navigateByUrl(details + '#applicant');
    http.expectOne(root).flush(fullDetails);
    harness.detectChanges();
    expect(currentTab()).toBe('Applicant');
    http.expectNone(root + '/at-a-glance');

    await harness.navigateByUrl(details + '#');
    http.expectOne(root + '/at-a-glance').flush(summary);
    harness.detectChanges();
    expect(router.routerState.snapshot.root.fragment).toBe('');
    expect(currentTab()).toBe('At a glance');
    http.expectNone(root);
    http.verify();
  });

  it('cancels the re-entry Summary when leaving the tab and reads it again on return', async () => {
    const { harness, http, router } = await navigate(details, { preload: enterOverview });
    await router.navigateByUrl(details + '#applicant');
    harness.detectChanges();
    const firstDetails = http.expectOne(root);
    await router.navigateByUrl(details);
    expect(firstDetails.cancelled).toBe(true);
    const pendingSummary = http.expectOne(root + '/at-a-glance');
    await router.navigateByUrl(details + '#applicant');
    harness.detectChanges();
    expect(pendingSummary.cancelled).toBe(true);
    const secondDetails = http.expectOne(root);
    await router.navigateByUrl(details);
    expect(secondDetails.cancelled).toBe(true);
    http.expectOne(root + '/at-a-glance').flush(summary);
    harness.detectChanges();
    expect(harness.routeNativeElement?.querySelector('#applicant-card-heading')).not.toBeNull();
    http.expectNone(root + '/header-summary');
    http.verify();
  });

  it('cancels full-details reads before another account opens and reloads on returning to the first account', async () => {
    const { harness, http, router } = await navigate(details + '#applicant', {
      preload: async (http) => (await pendingHeader(http)).flush(header, { headers: { ETag: '"v1"' } }),
    });
    http.expectOne(root).flush(fullDetails, { headers: { ETag: '"v2"' } });
    harness.detectChanges();
    const nextRoot = root.replace('11749', '11750');
    const second = router.navigateByUrl(details.replace('11749', '11750') + '#applicant');
    (await pendingHeader(http, nextRoot)).flush({ ...header, applicantAccountId: 11750, accountNumber: 'SECOND' });
    await second;
    harness.detectChanges();
    const secondDetails = http.expectOne(nextRoot);
    const returning = router.navigateByUrl(details + '#applicant');
    const firstHeader = await pendingHeader(http);
    expect(secondDetails.cancelled).toBe(true);
    firstHeader.flush(header, { headers: { ETag: '"v3"' } });
    await returning;
    harness.detectChanges();
    expect(harness.routeNativeElement!.textContent).toContain('Loading account details');
    http
      .expectOne(root)
      .flush({ ...fullDetails, mainEmail: 'returned@example.invalid' }, { headers: { ETag: '"v3"' } });
    harness.detectChanges();
    expect(harness.routeNativeElement!.textContent).toContain('returned@example.invalid');
    expect(harness.routeNativeElement!.querySelector('#applicant-account-freshness-warning')).toBeNull();
    http.verify();
  });

  it('cancels an old Refresh before the next Applicant reads finish', async () => {
    const { harness, http, router } = await navigate(details, { preload: (http) => enterOverview(http, '"v2"') });
    const page = harness.routeNativeElement!;
    page.querySelector<HTMLElement>('#applicant-account-refresh')!.click();
    const oldHeader = http.expectOne(root + '/header-summary');
    const oldSummary = http.expectOne(root + '/at-a-glance');
    const next = details.replace('11749', '11750');
    const nextNavigation = router.navigateByUrl(next);
    const nextRoot = root.replace('11749', '11750');
    const nextHeader = await pendingHeader(http, nextRoot);
    expect(oldHeader.cancelled).toBe(true);
    expect(oldSummary.cancelled).toBe(true);
    nextHeader.flush({ ...header, applicantAccountId: '11750', respondentAccountId: '11999', accountNumber: 'SECOND' });
    await nextNavigation;
    const nextSummary = http.expectOne(nextRoot + '/at-a-glance');
    harness.detectChanges();
    expect(page.textContent).toContain('Loading account details');
    expect(page.textContent).not.toContain(header.accountNumber);
    nextSummary.flush({ ...summary, applicantAccountId: 11750, respondentAccountId: '11999' });
    harness.detectChanges();
    expect(router.url).toBe(next);
    expect(page.textContent).toContain('SECOND');
    expect(page.querySelector('a[href="/cases/account/respondent/11999/details"]')).not.toBeNull();
    http.verify();
  });

  it('keeps Refresh available when a guard rejects navigation away during a refresh', async () => {
    const { harness, http, router } = await navigate(details, { preload: (http) => enterOverview(http, '"v2"') });
    const page = harness.routeNativeElement!;
    const refresh = page.querySelector<HTMLElement>('#applicant-account-refresh')!;
    refresh.focus();
    refresh.click();
    const pendingHeader = http.expectOne(root + '/header-summary');
    const pendingSummary = http.expectOne(root + '/at-a-glance');
    expect(await router.navigateByUrl('/blocked')).toBe(false);
    expect(pendingHeader.cancelled && pendingSummary.cancelled).toBe(true);
    TestBed.tick();
    const restored = page.querySelector<HTMLElement>('#applicant-account-refresh')!;
    expect(restored.getAttribute('aria-disabled')).toBeNull();
    expect(document.activeElement).toBe(restored);
    restored.click();
    respond(http);
    expect(page.textContent).toContain('Information is up to date');
    http.verify();
  });

  it('removes stale tab links before another click can cancel the permission-denied redirect', async () => {
    let finishErrorLoad!: (component: typeof ErrorPage) => void;
    const errorPage = new Promise<typeof ErrorPage>((resolve) => {
      finishErrorLoad = resolve;
    });
    const { harness, http, router } = await navigate(details, {
      loadPermissionDenied: () => errorPage,
      preload: (http) => enterOverview(http, '"v2"'),
    });
    const page = harness.routeNativeElement!;
    const tab = page.querySelector<HTMLAnchorElement>('a[href$="#applicant"]')!;

    page.querySelector<HTMLButtonElement>('#applicant-account-refresh')!.click();
    tab.focus();
    expect(document.activeElement).toBe(tab);
    const pendingHeader = http.expectOne(root + '/header-summary');
    const navigation = firstValueFrom(router.events.pipe(filter((event) => event instanceof NavigationEnd)));
    http.expectOne(root + '/at-a-glance').flush({ retriable: false }, { status: 403, statusText: 'Forbidden' });

    expect(tab.isConnected).toBe(false);
    expect(page.querySelector('#applicant-account-tabs')).toBeNull();
    tab.click();
    TestBed.tick();
    expect(document.activeElement).toBe(document.body);
    expect(page.querySelector('#applicant-account-refresh')).toBeNull();
    finishErrorLoad(ErrorPage);
    await navigation;

    expect(router.url).toBe('/error/permission-denied');
    expect(pendingHeader.cancelled).toBe(true);
    http.verify();
  });

  it('does not restore Refresh focus after a terminal read clears the account', async () => {
    const { harness, http } = await navigate(details, { preload: (http) => enterOverview(http, '"v2"') });
    const terminalRead = new Subject<{ status: 'unavailable' }>();
    const reads = harness
      .routeDebugElement!.query(By.directive(CasesAccountApplicantDetailsComponent))
      .injector.get(AccountDetailsReadService);
    vi.spyOn(reads, 'read').mockReturnValueOnce(terminalRead);
    const page = harness.routeNativeElement!;
    const refresh = page.querySelector<HTMLElement>('#applicant-account-refresh')!;
    refresh.focus();
    refresh.click();
    const pendingSummary = http.expectOne(root + '/at-a-glance');
    terminalRead.next({ status: 'unavailable' });
    TestBed.tick();

    expect(pendingSummary.cancelled).toBe(true);
    expect(page.querySelector('#applicant-account-tabs')).toBeNull();
    expect(page.querySelector('#applicant-account-refresh')).toBeNull();
    expect(page.querySelector('#applicant-account-freshness-confirmation')).toBeNull();
    expect(page.textContent).not.toContain(header.accountNumber);
    expect(document.activeElement).toBe(document.body);
    http.verify();
  });

  it('removes the initiating note link while admission fails terminally', async () => {
    let finish!: (component: typeof ErrorPage) => void;
    const { harness, http, router } = await navigate(details, {
      notes: 44,
      preload: (http) => enterOverview(http),
      loadPermissionDenied: () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    });
    const page = harness.routeNativeElement!;
    const note = page.querySelector<HTMLAnchorElement>('#applicant-account-add-note')!;
    note.focus();
    note.click();
    const held = await pendingHeader(http);
    harness.detectChanges();
    expect(note.isConnected).toBe(false);
    expect(page.querySelector('textarea')).toBeNull();
    held.flush({ retriable: false }, { status: 403, statusText: 'Forbidden' });
    await vi.waitFor(() => expect(finish).toBeDefined());
    note.click();
    finish(ErrorPage);
    await vi.waitFor(() => expect(router.url).toBe('/error/permission-denied'));
    http.verify();
  });

  it('cancels malformed direct admission and restores the shared error without Retry', async () => {
    const { harness, http } = await navigate(account + '/note/add', {
      notes: 44,
      preload: async (http) => (await pendingHeader(http)).flush({}),
    });
    expect(harness.routeNativeElement).toBeNull();
    expect(TestBed.inject(GlobalStore).bannerError()).toMatchObject({ error: true, title: 'There was a problem' });
    http.verify();
  });

  it.each([false, true])('restores a failed admission and respects moved focus (%s)', async (moved) => {
    const { harness, http, router } = await navigate(details, { notes: 44, preload: (http) => enterOverview(http) });
    const page = harness.routeNativeElement!;
    const note = () => page.querySelector<HTMLAnchorElement>('#applicant-account-add-note')!;
    const outside = document.createElement('button');
    document.body.append(outside);
    try {
      note().focus();
      note().click();
      const request = await pendingHeader(http);
      if (moved) outside.focus();
      const fail = { status: 503, statusText: 'Unavailable' };
      const problem = { retriable: true, operation_id: 'READ-123', title: 'Read failed', detail: 'Try again' };
      request.flush(problem, fail);
      (await pendingHeader(http)).flush(problem, fail);
      await vi.waitFor(() => expect(router.currentNavigation()).toBeNull());
      harness.detectChanges();
      TestBed.tick();
      expect(router.url).toBe(details);
      expect(TestBed.inject(GlobalStore).bannerError()).toMatchObject({ operationId: 'READ-123', error: true });
      expect(document.activeElement).toBe(moved ? outside : note());
      note().click();
      (await pendingHeader(http)).flush(header, { headers: { ETag: '"8"' } });
      await vi.waitFor(() => expect(router.url).toBe(account + '/note/add'));
      harness.detectChanges();
      expect(harness.routeNativeElement?.querySelector('textarea')?.value).toBe('');
      http.verify();
    } finally {
      outside.remove();
    }
  });

  it('refreshes Header and full Applicant details through the real tab reader', async () => {
    const { harness, http, router } = await navigate(details, { preload: (http) => enterOverview(http, '"v2"') });
    await router.navigateByUrl(details + '#applicant');
    harness.detectChanges();
    http.expectOne(root).flush(fullDetails, { headers: { ETag: '"v1"' } });
    harness.detectChanges();
    const page = harness.routeNativeElement!;
    const refresh = page.querySelector<HTMLButtonElement>('#applicant-account-refresh')!;
    expect(refresh.getAttribute('aria-disabled')).toBeNull();
    refresh.click();
    http.expectNone(root + '/at-a-glance');
    http.expectOne(root + '/header-summary').flush(header, { headers: { ETag: '"v2"' } });
    http.expectOne(root).flush(fullDetails, { headers: { ETag: '"v3"' } });
    harness.detectChanges();
    expect(page.querySelector('#applicant-account-freshness-confirmation')).toBeNull();
    refresh.click();
    refresh.click();
    http
      .expectOne(root)
      .flush({ ...fullDetails, mainEmail: 'refreshed@example.invalid' }, { headers: { ETag: '"v3"' } });
    http.expectOne(root + '/header-summary').flush(header, { headers: { ETag: '"v3"' } });
    harness.detectChanges();
    expect(page.querySelector('#applicant-account-freshness-confirmation')).not.toBeNull();
    expect(page.textContent).toContain('refreshed@example.invalid');
    http.verify();
  });

  it('keeps Applicant read errors between the shared header and tabs after a failed Refresh', async () => {
    const { harness, http } = await navigate(details, { preload: (http) => enterOverview(http, '"v2"') });
    const page = harness.routeNativeElement!;
    page.querySelector<HTMLElement>('#applicant-account-refresh')!.click();
    http.expectOne(root + '/header-summary').flush(null, { status: 204, statusText: 'No Content' });
    http.expectOne(root + '/at-a-glance').flush(null, { status: 204, statusText: 'No Content' });
    TestBed.tick();

    expect(page.querySelectorAll('app-cases-account-summary-header')).toHaveLength(1);
    const elements = page.querySelectorAll(
      'header#applicant-account-header, #applicant-account-read-error-header, #applicant-account-read-error-summary, nav#applicant-account-tabs',
    );
    expect(Array.from(elements, (element) => element.id)).toEqual([
      'applicant-account-header',
      'applicant-account-read-error-header',
      'applicant-account-read-error-summary',
      'applicant-account-tabs',
    ]);
    expect(page.querySelector('app-cases-account-summary-header app-account-details-read-error')).toBeNull();
    http.verify();
  });

  it('keeps a warning and restores Refresh when version tokens still differ', async () => {
    const { harness, http } = await navigate(details, { preload: (http) => enterOverview(http, '"v2"') });
    const page = harness.routeNativeElement!;
    const refresh = page.querySelector<HTMLButtonElement>('#applicant-account-refresh')!;
    refresh.focus();
    refresh.click();
    refresh.blur();
    harness.detectChanges();
    respond(http, '"v2"');
    expect(document.activeElement).toBe(refresh);
    expect(page.querySelector('#applicant-account-freshness-confirmation')).toBeNull();
    http.verify();
  });

  it('reloads both reads and dismisses a matching refresh confirmation', async () => {
    const { harness, http } = await navigate(details, { notes: 44, preload: (http) => enterOverview(http, '"v2"') });
    const page = harness.routeNativeElement!;
    page.querySelector<HTMLButtonElement>('#applicant-account-refresh')!.click();
    const note = page.querySelector<HTMLAnchorElement>('#applicant-account-add-note')!;
    note.focus();
    respond(http);
    expect(document.activeElement).toBe(note);
    const confirmation = page.querySelector('#applicant-account-freshness-confirmation');
    expect(confirmation?.textContent).toContain('Information is up to date');
    confirmation?.querySelector('button')?.click();
    TestBed.tick();
    expect(page.querySelector('#applicant-account-freshness-confirmation')).toBeNull();
    expect(page.querySelector('#applicant-account-freshness-warning')).toBeNull();
    http.verify();
  });
});
