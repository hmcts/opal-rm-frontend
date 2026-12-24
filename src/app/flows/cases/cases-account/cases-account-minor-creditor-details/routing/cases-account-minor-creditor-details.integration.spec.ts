import { CasesAccountNoteAddComponent } from '../../components/cases-account-note-add/cases-account-note-add.component';
import { CasesAccountMinorCreditorDetailsComponent } from '../cases-account-minor-creditor-details.component';
import { By } from '@angular/platform-browser';
import { Location } from '@angular/common';
import { APPLICANT_EDIT_COUNTRIES_MOCK as countries } from '../../../../services/opal-maintenance-service/mocks/opal-maintenance-applicant-edit-countries.mock';
import { CASES_MINOR_CREDITOR_FIELD_NAMES as F } from '../../../components/cases-minor-creditor-details-form/constants/cases-minor-creditor-field-names.constant';
import { MINOR_CREDITOR_ACCOUNT_DETAILS_MOCK as fullDetails } from '../../../../services/opal-maintenance-service/mocks/opal-maintenance-minor-creditor-details.mock';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideLocationMocks } from '@angular/common/testing';
import { Component, provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  GuardsCheckStart,
  ActivatedRoute,
  NavigationEnd,
  provideRouter,
  Router,
  withRouterConfig,
} from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { contentDigestInterceptor } from '@hmcts/opal-frontend-common/interceptors/content-digest';
import { httpErrorInterceptor } from '@hmcts/opal-frontend-common/interceptors/http-error';
import { httpRetryInterceptor } from '@hmcts/opal-frontend-common/interceptors/http-retry';
import { AppInsightsService } from '@hmcts/opal-frontend-common/services/app-insights-service';
import { AuthService } from '@hmcts/opal-frontend-common/services/auth-service';
import { OpalUserService } from '@hmcts/opal-frontend-common/services/opal-user-service';
import { OPAL_USER_STATE_MOCK } from '@hmcts/opal-frontend-common/services/opal-user-service/mocks';
import { PERMISSIONS } from '@app/constants/permissions.constant';
import { GlobalStore } from '@hmcts/opal-frontend-common/stores/global';
import { filter, firstValueFrom, of, Subject } from 'rxjs';
import type { AccountEditorRouteLoad } from '../../interfaces/account-editor-route-load.interface';
import type { AccountNoteAddEntry } from '../../interfaces/account-note-add-entry.interface';
import type { AccountNoteHeader } from '../../interfaces/account-note-config.interface';
import { AccountDetailsReadService } from '../../services/account-details-read.service';
import { casesAccountDetailsRoutes } from '../../routing/cases-account-details.routes';
import {
  MINOR_CREDITOR_ACCOUNT_AT_A_GLANCE_MOCK as summary,
  MINOR_CREDITOR_ACCOUNT_HEADER_MOCK as header,
} from '../../../../services/opal-maintenance-service/mocks/opal-maintenance-minor-creditor-account.mock';

@Component({ selector: 'app-test-error', template: '<h1>Error</h1>' })
class ErrorPage {}

describe('Minor Creditor account navigation and display', () => {
  const root = '/opal-maintenance-service/minor-creditor-accounts/11751';
  const account = '/cases/account/minor-creditor/11751';
  const details = account + '/details';

  async function navigate(
    url: string,
    options: {
      enabled?: boolean;
      notes?: number;
      search?: boolean;
      unit?: number | null;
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
    if (options.unit === null) user.business_unit_users.pop();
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

  it('renders a signed negative payout with an explicit minus for screen readers', async () => {
    const { harness, http } = await navigate(details, {
      preload: async (http) => {
        (await pendingHeader(http)).flush({ ...header, awaitingPayout: -12.5 });
        (await vi.waitFor(() => http.expectOne(root + '/at-a-glance'))).flush(summary);
      },
    });
    const payout = harness.routeNativeElement!.querySelector('#minor-creditor-account-payout')!;
    expect(payout.querySelector('[aria-hidden="true"]')?.textContent?.trim()).toBe('-£12.50');
    expect(payout.querySelector('.govuk-visually-hidden')?.textContent?.trim()).toBe('minus £12.50');
    http.verify();
  });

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
    expect(page.querySelector('#minor-creditor-account-payout')?.textContent).toContain('£360.00');
    expect(page.querySelector('a[href="/cases/account/respondent/11999/details"]')?.textContent).toContain('RM0011999');
    expect(page.textContent).toContain('Poland');
    http.verify();
  });

  it.each([
    [account + '/note/add', { search: false }, '/error/permission-denied'],
    [account.replace('11751', 'invalid') + '/note/add', {}, '/error/internal-server'],
    [account.replace('11751', '9007199254740992') + '/note/add/permission-denied', {}, '/error/internal-server'],
    [details, { enabled: false }, '/access-denied'],
    [details, { search: false }, '/error/permission-denied'],
    [details.replace('11751', 'invalid'), {}, '/error/internal-server'],
    [details.replace('11751', '9007199254740992'), {}, '/error/internal-server'],
  ] as const)('does not issue a Minor Creditor read for rejected entry %s', async (url, options, expected) => {
    const { http, router } = await navigate(url, options);
    expect(router.url).toBe(expected);
    http.verify();
  });

  it('keeps maintenance-only notes hidden and admits a notes-only owner', async () => {
    const { harness, http } = await navigate(details, { preload: (http) => enterOverview(http) });
    const page = harness.routeNativeElement!;
    const link = () => page.querySelector<HTMLAnchorElement>('#minor-creditor-account-add-note');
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
          awaitingPayout: 0,
        });
        (await vi.waitFor(() => http.expectOne(root + '/at-a-glance'))).flush({
          ...summary,
          creditor: { kind: 'organisation', name },
        });
      },
    });
    TestBed.inject(GlobalStore).setUserState({ ...OPAL_USER_STATE_MOCK, business_unit_users: [] });
    harness.detectChanges();
    const page = harness.routeNativeElement!;
    expect(page.querySelector('h1')?.textContent).toContain('Synthetic Agency');
    expect(page.querySelector('#minor-creditor-card-heading')?.closest('section')?.textContent).toContain('No data');
    expect(page.querySelector('#minor-creditor-account-add-note')).toBeNull();
    http.verify();
  });

  it('carries the active Minor Creditor tab through note denial and history restoration', async () => {
    const { harness, http, router } = await navigate(details + '#creditor', {
      unit: 44,
      notes: 45,
      preload: async (http) => {
        (await pendingHeader(http)).flush(header);
        http.expectNone(root + '/at-a-glance');
      },
    });
    http.expectOne(root).flush(fullDetails);
    harness.detectChanges();
    const page = harness.routeNativeElement!;
    const navigation = firstValueFrom(router.events.pipe(filter((event) => event instanceof NavigationEnd)));
    page.querySelector<HTMLAnchorElement>('#minor-creditor-account-add-note')!.click();
    await navigation;
    harness.detectChanges();
    const denied = account + '/note/add/permission-denied';
    const back = () => harness.routeNativeElement?.querySelector('a')?.getAttribute('href');
    expect(router.url).toBe(denied);
    expect(back()).toBe(details + '#creditor');
    http.expectNone(root + '/header-summary');
    router.setUpLocationChangeListener();
    const location = TestBed.inject(Location);
    location.back();
    (await pendingHeader(http)).flush(header);
    await vi.waitFor(() => expect(router.url).toBe(details + '#creditor'));
    harness.detectChanges();
    http.expectOne(root).flush(fullDetails);
    location.forward();
    await vi.waitFor(() => expect(router.url).toBe(denied));
    harness.detectChanges();
    expect(back()).toBe(details + '#creditor');
    await navigateWithPreload(router, details, () => enterOverview(http));
    await router.navigateByUrl(denied, { state: { returnTab: 'creditor' }, info: { returnTab: 'invalid' } });
    harness.detectChanges();
    expect(back()).toBe(details);
    http.verify();
  });

  it.each([
    [{ ...header, partyId: undefined }, 'Ms Synthetic EXAMPLE'],
    [{ ...header, kind: 'organisation', name: { organisationName: 'Synthetic Ltd' } }, 'Synthetic Ltd'],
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
        accountId: 11751,
        recordType: 'minor creditor account',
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

  it('retains Header and reports a non-object Summary as a failed read', async () => {
    const { harness, http } = await navigate(details, {
      preload: async (http) => {
        (await pendingHeader(http)).flush(header);
        (await vi.waitFor(() => http.expectOne(root + '/at-a-glance'))).flush([]);
      },
    });
    const page = harness.routeNativeElement!;
    expect(page.textContent).toContain(header.accountNumber);
    expect(page.querySelector('#minor-creditor-card-heading')).toBeNull();
    const banner = page.querySelector('#minor-creditor-account-read-error-summary');
    expect(banner?.textContent).toContain('There was a problem');
    expect(banner?.querySelector('button, a')).toBeNull();
    http.verify();
  });

  it('selects and reloads At a glance on empty fragment entry and return from Creditor', async () => {
    const { harness, http, router } = await navigate(details + '#', { preload: enterOverview });
    const currentTab = () =>
      harness.routeNativeElement
        ?.querySelector('#minor-creditor-account-tabs [aria-current="page"]')
        ?.textContent?.trim();
    expect(router.routerState.snapshot.root.fragment).toBe('');
    expect(currentTab()).toBe('At a glance');
    http.expectNone(root);

    await harness.navigateByUrl(details + '#creditor');
    http.expectOne(root).flush(fullDetails);
    harness.detectChanges();
    expect(currentTab()).toBe('Creditor');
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
    await router.navigateByUrl(details + '#creditor');
    harness.detectChanges();
    const firstDetails = http.expectOne(root);
    await router.navigateByUrl(details);
    expect(firstDetails.cancelled).toBe(true);
    const pendingSummary = http.expectOne(root + '/at-a-glance');
    await router.navigateByUrl(details + '#creditor');
    harness.detectChanges();
    expect(pendingSummary.cancelled).toBe(true);
    const secondDetails = http.expectOne(root);
    await router.navigateByUrl(details);
    expect(secondDetails.cancelled).toBe(true);
    http.expectOne(root + '/at-a-glance').flush(summary);
    harness.detectChanges();
    expect(harness.routeNativeElement?.querySelector('#minor-creditor-card-heading')).not.toBeNull();
    http.expectNone(root + '/header-summary');
    http.verify();
  });

  it('cancels an old Refresh before the next Minor Creditor reads finish', async () => {
    const { harness, http, router } = await navigate(details, { preload: (http) => enterOverview(http, '"v2"') });
    const page = harness.routeNativeElement!;
    page.querySelector<HTMLElement>('#minor-creditor-account-refresh')!.click();
    const oldHeader = http.expectOne(root + '/header-summary');
    const oldSummary = http.expectOne(root + '/at-a-glance');
    const next = details.replace('11751', '11752');
    const nextNavigation = router.navigateByUrl(next);
    const nextRoot = root.replace('11751', '11752');
    const nextHeader = await pendingHeader(http, nextRoot);
    expect(oldHeader.cancelled).toBe(true);
    expect(oldSummary.cancelled).toBe(true);
    nextHeader.flush({ ...header, creditorAccountId: 11752, respondentAccountId: '11999', accountNumber: 'SECOND' });
    await nextNavigation;
    const nextSummary = http.expectOne(nextRoot + '/at-a-glance');
    harness.detectChanges();
    expect(page.textContent).toContain('Loading account details');
    expect(page.textContent).not.toContain(header.accountNumber);
    nextSummary.flush({ ...summary, creditorAccountId: 11752, respondentAccountId: '11999' });
    harness.detectChanges();
    expect(router.url).toBe(next);
    expect(page.textContent).toContain('SECOND');
    expect(page.querySelector('a[href="/cases/account/respondent/11999/details"]')).not.toBeNull();
    http.verify();
  });

  it('keeps Refresh available when a guard rejects navigation away during a refresh', async () => {
    const { harness, http, router } = await navigate(details, { preload: (http) => enterOverview(http, '"v2"') });
    const page = harness.routeNativeElement!;
    const refresh = page.querySelector<HTMLElement>('#minor-creditor-account-refresh')!;
    refresh.focus();
    refresh.click();
    const pendingHeader = http.expectOne(root + '/header-summary');
    const pendingSummary = http.expectOne(root + '/at-a-glance');
    expect(await router.navigateByUrl('/blocked')).toBe(false);
    expect(pendingHeader.cancelled && pendingSummary.cancelled).toBe(true);
    TestBed.tick();
    const restored = page.querySelector<HTMLElement>('#minor-creditor-account-refresh')!;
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
    const tab = page.querySelector<HTMLAnchorElement>('a[href$="#creditor"]')!;

    page.querySelector<HTMLButtonElement>('#minor-creditor-account-refresh')!.click();
    tab.focus();
    expect(document.activeElement).toBe(tab);
    const pendingHeader = http.expectOne(root + '/header-summary');
    const navigation = firstValueFrom(router.events.pipe(filter((event) => event instanceof NavigationEnd)));
    http.expectOne(root + '/at-a-glance').flush({ retriable: false }, { status: 403, statusText: 'Forbidden' });

    expect(tab.isConnected).toBe(false);
    expect(page.querySelector('#minor-creditor-account-tabs')).toBeNull();
    tab.click();
    TestBed.tick();
    expect(document.activeElement).toBe(document.body);
    expect(page.querySelector('#minor-creditor-account-refresh')).toBeNull();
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
      .routeDebugElement!.query(By.directive(CasesAccountMinorCreditorDetailsComponent))
      .injector.get(AccountDetailsReadService);
    vi.spyOn(reads, 'read').mockReturnValueOnce(terminalRead);
    const page = harness.routeNativeElement!;
    const refresh = page.querySelector<HTMLElement>('#minor-creditor-account-refresh')!;
    refresh.focus();
    refresh.click();
    const pendingSummary = http.expectOne(root + '/at-a-glance');
    terminalRead.next({ status: 'unavailable' });
    TestBed.tick();

    expect(pendingSummary.cancelled).toBe(true);
    expect(page.querySelector('#minor-creditor-account-tabs')).toBeNull();
    expect(page.querySelector('#minor-creditor-account-refresh')).toBeNull();
    expect(page.querySelector('#minor-creditor-account-freshness-confirmation')).toBeNull();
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
    const note = page.querySelector<HTMLAnchorElement>('#minor-creditor-account-add-note')!;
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
    const note = () => page.querySelector<HTMLAnchorElement>('#minor-creditor-account-add-note')!;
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

  it('refreshes Header and the active Creditor read and confirms only comparable matching versions', async () => {
    const { harness, http, router } = await navigate(details, { preload: (http) => enterOverview(http, '"v2"') });
    await router.navigateByUrl(details + '#creditor');
    harness.detectChanges();
    http.expectOne(root).flush(fullDetails, { headers: { ETag: '"v2"' } });
    harness.detectChanges();
    const page = harness.routeNativeElement!;
    const refresh = page.querySelector<HTMLButtonElement>('#minor-creditor-account-refresh')!;
    expect(refresh.getAttribute('aria-disabled')).toBeNull();
    refresh.click();
    http.expectNone(root + '/at-a-glance');
    http.expectOne(root + '/header-summary').flush(header, { headers: { ETag: '"v2"' } });
    http.expectOne(root).flush(fullDetails, { headers: { ETag: '"v3"' } });
    harness.detectChanges();
    expect(page.querySelector('#minor-creditor-account-freshness-confirmation')).toBeNull();
    expect(page.querySelector('#minor-creditor-account-freshness-warning')).not.toBeNull();
    refresh.click();
    refresh.click();
    http.expectOne(root + '/header-summary').flush({ ...header, awaitingPayout: 125.5 }, { headers: { ETag: '"v3"' } });
    http
      .expectOne(root)
      .flush({ ...fullDetails, bank: { type: 'None or not applicable' } }, { headers: { ETag: '"v3"' } });
    harness.detectChanges();
    expect(page.querySelector('#minor-creditor-account-payout')?.textContent).toContain('£125.50');
    expect(page.querySelector('#minor-creditor-tab-heading')?.textContent).toContain('None or not applicable');
    expect(page.querySelector('#minor-creditor-account-freshness-confirmation')).not.toBeNull();
    http.verify();
  });

  it('keeps Minor Creditor read errors between the shared header and tabs after a failed Refresh', async () => {
    const { harness, http } = await navigate(details, { preload: (http) => enterOverview(http, '"v2"') });
    const page = harness.routeNativeElement!;
    page.querySelector<HTMLElement>('#minor-creditor-account-refresh')!.click();
    http.expectOne(root + '/header-summary').flush(null, { status: 204, statusText: 'No Content' });
    http.expectOne(root + '/at-a-glance').flush(null, { status: 204, statusText: 'No Content' });
    TestBed.tick();

    expect(page.querySelectorAll('app-cases-account-summary-header')).toHaveLength(1);
    const elements = page.querySelectorAll(
      'header#minor-creditor-account-header, #minor-creditor-account-read-error-header, #minor-creditor-account-read-error-summary, nav#minor-creditor-account-tabs',
    );
    expect(Array.from(elements, (element) => element.id)).toEqual([
      'minor-creditor-account-header',
      'minor-creditor-account-read-error-header',
      'minor-creditor-account-read-error-summary',
      'minor-creditor-account-tabs',
    ]);
    expect(page.querySelector('app-cases-account-summary-header app-account-details-read-error')).toBeNull();
    http.verify();
  });

  it('keeps a warning and restores Refresh when version tokens still differ', async () => {
    const { harness, http } = await navigate(details, { preload: (http) => enterOverview(http, '"v2"') });
    const page = harness.routeNativeElement!;
    const refresh = page.querySelector<HTMLButtonElement>('#minor-creditor-account-refresh')!;
    refresh.focus();
    refresh.click();
    refresh.blur();
    harness.detectChanges();
    respond(http, '"v2"');
    expect(document.activeElement).toBe(refresh);
    expect(page.querySelector('#minor-creditor-account-freshness-confirmation')).toBeNull();
    http.verify();
  });

  it('reloads both reads and dismisses a matching refresh confirmation', async () => {
    const { harness, http } = await navigate(details, { notes: 44, preload: (http) => enterOverview(http, '"v2"') });
    const page = harness.routeNativeElement!;
    page.querySelector<HTMLButtonElement>('#minor-creditor-account-refresh')!.click();
    const note = page.querySelector<HTMLAnchorElement>('#minor-creditor-account-add-note')!;
    note.focus();
    respond(http);
    expect(document.activeElement).toBe(note);
    const confirmation = page.querySelector('#minor-creditor-account-freshness-confirmation');
    expect(confirmation?.textContent).toContain('Information is up to date');
    confirmation?.querySelector('button')?.click();
    TestBed.tick();
    expect(page.querySelector('#minor-creditor-account-freshness-confirmation')).toBeNull();
    expect(page.querySelector('#minor-creditor-account-freshness-warning')).toBeNull();
    http.verify();
  });
  it('opens Creditor Header first, announces the pending read below tabs and renders one combined card', async () => {
    const { harness, http } = await navigate(details + '#creditor', {
      preload: async (http) => {
        const pending = await pendingHeader(http);
        http.expectNone(root);
        pending.flush(header);
      },
    });
    const page = harness.routeNativeElement!;
    expect(page.textContent).toContain('Loading account details');
    expect(
      page
        .querySelector('#minor-creditor-account-tabs')!
        .compareDocumentPosition(page.querySelector('#minor-creditor-account-loading')!) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    http.expectNone(root + '/at-a-glance');
    http.expectOne(root).flush(fullDetails);
    harness.detectChanges();
    expect(page.querySelector('h2#creditor-details-heading')?.textContent).toContain('Creditor details');
    expect(page.querySelectorAll('h3.govuk-summary-card__title')).toHaveLength(1);
    expect(page.querySelector('#minor-creditor-tab-heading')?.textContent).toContain('Poland');
    expect(page.querySelector('#minor-creditor-tab-change')?.getAttribute('href')).toBe(account + '/creditor/change');
    http.verify();
  });

  it.each([null, undefined])(
    'preserves the legacy Header and overview without party %s, refusing only the Creditor card',
    async (partyId) => {
      const { harness, http, router } = await navigate(details + '#creditor', {
        notes: 44,
        preload: async (http) => (await pendingHeader(http)).flush({ ...header, partyId }),
      });
      http.expectNone(root);
      const page = harness.routeNativeElement!;
      expect(page.querySelector('h1')?.textContent).toContain('Synthetic EXAMPLE');
      expect(page.querySelector('#creditor-details-read-error')?.textContent).toContain('There was a problem');
      expect(page.querySelector('#minor-creditor-tab-heading')).toBeNull();
      await router.navigateByUrl(details);
      http.expectOne(root + '/at-a-glance').flush(summary);
      harness.detectChanges();
      expect(page.querySelector('#minor-creditor-card-heading')).not.toBeNull();
      http.expectNone(root + '/header-summary');
      await navigateWithPreload(router, account + '/note/add', async () =>
        (await pendingHeader(http)).flush({ ...header, partyId }, { headers: { ETag: '"7"' } }),
      );
      harness.detectChanges();
      expect(harness.routeNativeElement!.querySelector('h1')?.textContent).toContain('Add account note');
      http.expectNone(root);
      http.verify();
    },
  );

  const change = account + '/creditor/change';
  const editorDetails = {
    ...fullDetails,
    address: { ...fullDetails.address, countryId: 826, country: 'United Kingdom' },
  };
  const countryUrl = '/opal-maintenance-service/countries?active=true';
  const cancel = '#create_casefile_minor_creditor_cancel a';
  const startChange = () =>
    navigate(change, {
      preload: async (http) => {
        const request = await pendingHeader(http);
        http.expectNone(root);
        http.expectNone(countryUrl);
        request.flush(header);
      },
    });

  function finishChange(http: HttpTestingController, harness: RouterTestingHarness) {
    http.expectOne(root).flush(editorDetails, { headers: { ETag: '"7"' } });
    http.expectOne(countryUrl).flush(countries);
    harness.detectChanges();
    expect(harness.routeNativeElement!.querySelector<HTMLInputElement>('#' + F.firstNames)?.value).toBe('Synthetic');
  }

  it('fails closed before Details when the Header cannot identify the party', async () => {
    const { harness, http } = await navigate(change, {
      preload: async (http) => (await pendingHeader(http)).flush({ ...header, partyId: null }),
    });
    http.expectNone(root);
    http.expectOne(countryUrl).flush(countries);
    harness.detectChanges();
    expect(harness.routeNativeElement!.querySelector('form')).toBeNull();
    expect(harness.routeNativeElement!.textContent).toContain('There was a problem');
    http.verify();
  });

  it.each([
    { grant: null, editable: false },
    { grant: 45, editable: false },
    { grant: 44, editable: true },
  ])(
    'allows setup for explicit None only with a current grant in the owning unit (grant $grant)',
    async ({ grant, editable }) => {
      const { harness, http } = await startChange();
      const global = TestBed.inject(GlobalStore);
      const user = global.userState();
      const bankRole = {
        ...user.business_unit_users[0],
        business_unit_id: grant ?? 44,
        permissions: [
          { permission_id: PERMISSIONS['view-creditor-bank-details'], permission_name: 'View Creditor Bank Details' },
        ],
      };
      global.setUserState({ ...user, business_unit_users: grant ? [...user.business_unit_users, bankRole] : [] });
      http
        .expectOne(root)
        .flush({ ...editorDetails, bank: { type: 'None or not applicable' } }, { headers: { ETag: '"7"' } });
      http.expectOne(countryUrl).flush(countries);
      harness.detectChanges();
      const page = harness.routeNativeElement!;
      expect(page.textContent?.includes('You do not have permission to view bank details')).toBe(!editable);
      expect(!!page.querySelector('#' + F.bankType + '-uk')).toBe(editable);
      http.verify();
    },
  );

  async function submitChange() {
    const { harness, http, router } = await startChange();
    finishChange(http, harness);
    const page = harness.routeNativeElement!;
    const field = page.querySelector<HTMLInputElement>('#' + F.firstNames)!;
    field.value = 'Updated';
    field.dispatchEvent(new Event('input', { bubbles: true }));
    harness.detectChanges();
    page.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    harness.detectChanges();
    const request = await vi.waitFor(() => http.expectOne({ method: 'PATCH', url: root }));
    return { harness, http, router, request, field };
  }

  it('waits for a successful pending save before continuing a chosen navigation without a second write', async () => {
    const { http, router, request } = await submitChange();
    const started = firstValueFrom(router.events.pipe(filter((event) => event instanceof GuardsCheckStart)));
    const leaving = router.navigateByUrl('/access-denied');
    await started;
    TestBed.tick();
    expect(router.url).toBe(change);
    expect(request.cancelled).toBe(false);
    request.flush({});
    expect(await leaving).toBe(true);
    expect(router.url).toBe('/access-denied');
    http.verify();
  });

  it.each(['retryable conflict', 'network timeout'])(
    'keeps the draft, ETag and unload protection after a %s',
    async (failure) => {
      const { harness, http, request, field } = await submitChange();
      if (failure === 'network timeout') request.error(new ProgressEvent('timeout'));
      else request.flush({ retriable: true, operation_id: 'EDIT' }, { status: 409, statusText: 'Conflict' });
      harness.detectChanges();
      expect(field.value).toBe('Updated');
      expect(harness.routeNativeElement!.querySelector('form')!.hasAttribute('inert')).toBe(false);
      const unload = new Event('beforeunload', { cancelable: true });
      window.dispatchEvent(unload);
      expect(unload.defaultPrevented).toBe(true);
      http.expectNone(root);
      harness
        .routeNativeElement!.querySelector('form')!
        .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
      const retry = await vi.waitFor(() => http.expectOne({ method: 'PATCH', url: root }));
      expect(retry.request.headers.get('If-Match')).toBe('"7"');
      retry.flush({ retriable: true }, { status: 503, statusText: 'Unavailable' });
      http.verify();
    },
  );

  it('admits through one Header, displays loading until both reads settle and returns to Creditor on clean Cancel', async () => {
    const { harness, http, router } = await startChange();
    const page = harness.routeNativeElement!;
    expect(router.url).toBe(change);
    expect(page.querySelector('output')?.textContent).toContain('Loading Minor creditor details');
    http.expectNone(root + '/at-a-glance');
    finishChange(http, harness);
    const returned = firstValueFrom(router.events.pipe(filter((event) => event instanceof NavigationEnd)));
    page.querySelector<HTMLAnchorElement>(cancel)!.click();
    (await pendingHeader(http)).flush(header);
    await returned;
    expect(router.url).toBe(details + '#creditor');
    harness.detectChanges();
    http.expectOne(root).flush(fullDetails);
    http.verify();
  });

  it('recovers interrupted editor setup after a rejected navigation', async () => {
    const { harness, http, router } = await startChange();
    const pending = http.expectOne(root);
    const reference = http.expectOne(countryUrl);
    expect(await router.navigateByUrl('/blocked')).toBe(false);
    expect(pending.cancelled).toBe(true);
    if (!reference.cancelled) reference.flush(countries);
    else http.expectOne(countryUrl).flush(countries);
    http.expectOne(root).flush(editorDetails, { headers: { ETag: '"7"' } });
    harness.detectChanges();
    expect(harness.routeNativeElement!.querySelector('form')).not.toBeNull();
    http.verify();
  });

  it.each(['identity', 'version', 'countries'])(
    'refuses editor setup on invalid %s without a write',
    async (failure) => {
      const { harness, http } = await startChange();
      http.expectOne(root).flush(failure === 'identity' ? { ...editorDetails, partyId: 123 } : editorDetails, {
        headers: { ETag: failure === 'version' ? '' : '"7"' },
      });
      http.expectOne(countryUrl).flush(failure === 'countries' ? { count: 0, refData: [] } : countries);
      harness.detectChanges();
      expect(harness.routeNativeElement!.querySelector('form')).toBeNull();
      expect(harness.routeNativeElement!.textContent).toContain('There was a problem');
      http.verify();
    },
  );

  it('renders the real action-denial page and returns to Creditor after direct entry', async () => {
    const { harness, http, router } = await navigate(account + '/creditor/change/permission-denied', { unit: 45 });
    expect(harness.routeNativeElement!.querySelector('h1')?.textContent).toContain(
      'You do not have permission for this',
    );
    const back = harness.routeNativeElement!.querySelector<HTMLAnchorElement>('#minor-creditor-account-change-return')!;
    expect(back.textContent).toContain('Go back');
    const returning = firstValueFrom(router.events.pipe(filter((event) => event instanceof NavigationEnd)));
    back.click();
    (await pendingHeader(http)).flush(header);
    await returning;
    harness.detectChanges();
    http.expectOne(root).flush(fullDetails);
    harness.detectChanges();
    expect(router.url).toBe(details + '#creditor');
    expect(harness.routeNativeElement!.querySelector('#minor-creditor-tab-change')?.getAttribute('href')).toBe(
      account + '/creditor/change/permission-denied',
    );
    http.verify();
  });

  it('keeps name, address and bank type with the permission message and hides Change without maintenance', async () => {
    const { harness, http } = await navigate(details + '#creditor', {
      unit: null,
      preload: async (http) => (await pendingHeader(http)).flush(header),
    });
    http.expectOne(root).flush({ ...fullDetails, bank: { type: 'Non-UK bank account' } });
    harness.detectChanges();
    const page = harness.routeNativeElement!;
    const card = page.querySelector('#minor-creditor-tab-heading')!;
    expect(card.textContent).toContain('Synthetic EXAMPLE');
    expect(card.textContent).toContain('Poland');
    expect(card.textContent).toContain('Non-UK bank account');
    expect(card.textContent).toContain('You do not have permission to view bank details on this account');
    expect(
      card.querySelector('dl')!.compareDocumentPosition(card.querySelector('#creditor-bank-permission-message')!) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(card.querySelectorAll('dt')).toHaveLength(3);
    expect(page.querySelector('#minor-creditor-tab-change')).toBeNull();
    expect(page.querySelector('#minor-creditor-account-add-note')).toBeNull();
    http.verify();
  });
  it.each(['initial read', 'Refresh'])(
    'preserves the Creditor tab when Change setup fails during %s',
    async (phase) => {
      const { harness, http, router } = await navigate(details + '#creditor', {
        preload: async (http) => (await pendingHeader(http)).flush(header, { headers: { ETag: '"v1"' } }),
      });
      const page = harness.routeNativeElement!;
      if (phase === 'Refresh') {
        http.expectOne(root).flush(fullDetails, { headers: { ETag: '"v2"' } });
        harness.detectChanges();
        page.querySelector<HTMLAnchorElement>('#minor-creditor-account-refresh')!.click();
        http.expectOne(root + '/header-summary').flush(header, { headers: { ETag: '"v3"' } });
      }
      const abandoned = http.expectOne(root);
      const attempt = router.navigateByUrl(account + '/creditor/change');
      (await pendingHeader(http)).flush(
        { retriable: true, operation_id: 'CREDITOR-SETUP-PENDING' },
        { status: 503, statusText: 'Unavailable' },
      );
      (await pendingHeader(http)).flush(
        { retriable: true, operation_id: 'CREDITOR-SETUP-PENDING' },
        { status: 503, statusText: 'Unavailable' },
      );
      expect(await attempt).toBe(false);
      expect(abandoned.cancelled).toBe(true);
      harness.detectChanges();
      expect(router.url).toBe(details + '#creditor');
      if (phase === 'initial read') {
        expect(page.querySelector('#creditor-details-read-error')?.textContent).toContain('CREDITOR-SETUP-PENDING');
        http.expectNone(root);
        await router.navigateByUrl(details);
        http.expectOne(root + '/at-a-glance').flush(summary);
        await router.navigateByUrl(details + '#creditor');
        harness.detectChanges();
        http.expectOne(root).flush(fullDetails, { headers: { ETag: '"v2"' } });
        harness.detectChanges();
      } else {
        expect(TestBed.inject(GlobalStore).bannerError().operationId).toBe('CREDITOR-SETUP-PENDING');
        expect(page.querySelector('#minor-creditor-account-refresh')?.getAttribute('aria-disabled')).toBeNull();
      }
      expect(page.querySelector('#minor-creditor-tab-heading')?.textContent).toContain('Synthetic EXAMPLE');
      expect(page.querySelector('#minor-creditor-tab-change')).not.toBeNull();
      const recovered = router.navigateByUrl(account + '/creditor/change');
      (await pendingHeader(http)).flush(header);
      expect(await recovered).toBe(true);
      harness.detectChanges();
      finishChange(http, harness);
      http.verify();
    },
  );
  it('reloads the party when the same account is resolved again with a changed identity', async () => {
    const { harness, http, router } = await navigate(details + '#creditor', {
      preload: async (http) => (await pendingHeader(http)).flush(header),
    });
    http.expectOne(root).flush(fullDetails);
    harness.detectChanges();
    const page = harness.routeNativeElement!;
    expect(page.querySelector('#minor-creditor-tab-heading')?.textContent).toContain('00001234');
    const next = { ...header, partyId: fullDetails.partyId + 1, name: { surname: 'Second' } };
    const navigating = router.navigateByUrl(details + ';view=next#creditor');
    (await pendingHeader(http)).flush(next, { headers: { ETag: '"v2"' } });
    await navigating;
    harness.detectChanges();
    const pending = http.match(root);
    expect(page.querySelector('#minor-creditor-account-heading')?.textContent).toContain('SECOND');
    expect(page.querySelector('#minor-creditor-tab-heading')).toBeNull();
    expect(pending).toHaveLength(1);
    pending[0].flush({
      ...fullDetails,
      partyId: next.partyId,
      name: next.name,
      bank: { type: 'None or not applicable' },
    });
    harness.detectChanges();
    expect(page.querySelector('#minor-creditor-tab-heading')?.textContent).toContain('SECOND');
    expect(page.textContent).not.toContain('00001234');
    http.verify();
  });

  it('keeps Go back current on the reused permission-denied route', async () => {
    const suffix = '/creditor/change/permission-denied';
    const { harness, http, router } = await navigate(account + suffix);
    const next = account.replace('11751', '11752');
    await router.navigateByUrl(next + suffix);
    harness.detectChanges();
    expect(
      harness.routeNativeElement!.querySelector('#minor-creditor-account-change-return')?.getAttribute('href'),
    ).toBe(next + '/details#creditor');
    http.verify();
  });

  it.each(['UK bank account', 'Non-UK bank account'])(
    'never carries a previous None into the PATCH for a reused account with withheld %s details',
    async (type) => {
      const { harness, http, router } = await startChange();
      http
        .expectOne(root)
        .flush({ ...editorDetails, bank: { type: 'None or not applicable' } }, { headers: { ETag: '"7"' } });
      http.expectOne(countryUrl).flush(countries);
      harness.detectChanges();
      expect(harness.routeNativeElement!.textContent).toContain('None or not applicable');

      const api = root.replace('11751', '11752');
      const identity = { creditorAccountId: 11752, partyId: 117520 };
      const navigation = router.navigateByUrl(change.replace('11751', '11752'));
      (await pendingHeader(http, api)).flush({ ...header, ...identity });
      await navigation;
      harness.detectChanges();
      http.expectOne(api).flush({ ...editorDetails, ...identity, bank: { type } }, { headers: { ETag: '"9"' } });
      harness.detectChanges();
      const page = harness.routeNativeElement!;
      expect(page.textContent).toContain(type);
      expect(page.textContent).not.toContain('None or not applicable');
      const line = page.querySelector<HTMLInputElement>('#' + F.addressLine1)!;
      line.value = 'New address';
      line.dispatchEvent(new Event('input', { bubbles: true }));
      page.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
      const request = await vi.waitFor(() => http.expectOne({ method: 'PATCH', url: api }));
      const { minor_creditor_details: amendment } = JSON.parse(request.request.body);
      expect(amendment).toMatchObject({ party_id: '117520', address_details: { address_line_1: 'New address' } });
      expect(amendment).not.toHaveProperty('bank_account_details');
      expect(request.request.headers.get('If-Match')).toBe('"9"');
      request.flush({ retriable: true }, { status: 503, statusText: 'Unavailable' });
      http.verify();
    },
  );

  it('removes the previous editor and returns to the current account after reuse', async () => {
    const { harness, http, router } = await startChange();
    finishChange(http, harness);
    const next = account.replace('11751', '11752');
    const api = root.replace('11751', '11752');
    const navigation = router.navigateByUrl(next + '/creditor/change');
    const identity = { creditorAccountId: 11752, partyId: 117520 };
    const nextHeader = { ...header, ...identity };
    (await pendingHeader(http, api)).flush(nextHeader);
    await navigation;
    harness.detectChanges();
    expect(harness.routeNativeElement!.querySelector('form')).toBeNull();
    http
      .expectOne(api)
      .flush(
        { ...editorDetails, ...identity, name: { forenames: 'Next', surname: 'Example' } },
        { headers: { ETag: '"9"' } },
      );
    harness.detectChanges();
    expect(harness.routeNativeElement!.querySelector<HTMLInputElement>('#' + F.firstNames)?.value).toBe('Next');
    const returned = firstValueFrom(router.events.pipe(filter((event) => event instanceof NavigationEnd)));
    harness.routeNativeElement!.querySelector<HTMLAnchorElement>(cancel)!.click();
    (await pendingHeader(http, api)).flush(nextHeader);
    await returned;
    expect(router.url).toBe(next + '/details#creditor');
    harness.detectChanges();
    http.expectOne(api).flush({ ...fullDetails, ...identity });
    http.verify();
  });

  it('keeps forward Refresh access when rejected navigation resumes a slow entry read', async () => {
    const { harness, http, router } = await navigate(details + '#creditor', {
      preload: async (http) => (await pendingHeader(http)).flush(header, { headers: { ETag: '"v1"' } }),
    });
    const initial = http.expectOne(root);
    const heading = harness.routeNativeElement!.querySelector<HTMLElement>('#minor-creditor-account-heading')!;
    heading.focus();
    expect(await router.navigateByUrl('/blocked')).toBe(false);
    expect(initial.cancelled).toBe(true);
    http.expectOne(root).flush(fullDetails, { headers: { ETag: '"v2"' } });
    TestBed.tick();
    const warning = harness.routeNativeElement!.querySelector<HTMLElement>(
      '#minor-creditor-account-freshness-warning',
    )!;
    expect(warning).not.toBeNull();
    expect(document.activeElement).toBe(warning);
    http.verify();
  });
});
