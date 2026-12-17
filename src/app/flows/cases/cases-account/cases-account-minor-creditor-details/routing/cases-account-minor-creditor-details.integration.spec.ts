import { MINOR_CREDITOR_ACCOUNT_DETAILS_MOCK as fullDetails } from '../../../services/opal-maintenance-service/mocks/opal-maintenance-minor-creditor-details.mock';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideLocationMocks } from '@angular/common/testing';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  ActivatedRoute,
  convertToParamMap,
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
import { GlobalStore } from '@hmcts/opal-frontend-common/stores/global';
import { BehaviorSubject, filter, firstValueFrom, of, Subject } from 'rxjs';
import { AccountDetailsReadService } from '../../services/account-details-read.service';
import { CasesAccountMinorCreditorDetailsComponent } from '../cases-account-minor-creditor-details.component';
import { casesAccountDetailsRoutes } from '../../routing/cases-account-details.routes';
import {
  MINOR_CREDITOR_ACCOUNT_AT_A_GLANCE_MOCK as summary,
  MINOR_CREDITOR_ACCOUNT_HEADER_MOCK as header,
} from '../../../services/opal-maintenance-service/mocks/opal-maintenance-minor-creditor-account.mock';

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
    TestBed.configureTestingModule({
      providers: [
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
    [details, { enabled: false }, '/access-denied'],
    [details, { search: false }, '/error/permission-denied'],
    [details.replace('11751', 'invalid'), {}, '/error/internal-server'],
    [details.replace('11751', '9007199254740992'), {}, '/error/internal-server'],
  ] as const)('does not issue a Minor Creditor read for rejected entry %s', async (url, options, expected) => {
    const { http, router } = await navigate(url, options);
    expect(router.url).toBe(expected);
    http.verify();
  });

  it('waits for a reused component to receive a Minor Creditor ID and keeps actions hidden until user state loads', () => {
    const paramMap = new BehaviorSubject(convertToParamMap({}));
    TestBed.configureTestingModule({
      imports: [CasesAccountMinorCreditorDetailsComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: ActivatedRoute,
          useValue: { paramMap, fragment: of(null), snapshot: { data: { note: true }, fragment: null } },
        },
      ],
    });
    const fixture = TestBed.createComponent(CasesAccountMinorCreditorDetailsComponent);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('h1').textContent).toContain('Add account note');
    const http = TestBed.inject(HttpTestingController);
    http.verify();
    paramMap.next(convertToParamMap({ creditorAccountId: String(header.creditorAccountId) }));
    http.expectOne(root + '/header-summary').flush(header);
    TestBed.tick();
    expect(fixture.nativeElement.querySelector('#minor-creditor-account-add-note')).toBeNull();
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
      unit: 45,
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
    http.expectOne(root + '/header-summary').flush(header);
    harness.detectChanges();
    expect(harness.routeNativeElement?.querySelector('a')?.getAttribute('href')).toBe(details + '#creditor');

    await navigateWithPreload(router, details, () => enterOverview(http));
    await router.navigateByUrl(account + '/note/add', { state: { returnTab: 'creditor' } });
    http.expectOne(root + '/header-summary').flush(header);
    harness.detectChanges();
    expect(harness.routeNativeElement?.querySelector('a')?.getAttribute('href')).toBe(details + '#creditor');
    http.verify();
  });

  it('shows the note permission decision against the returned owning unit', async () => {
    const { harness, http } = await navigate(account + '/note/add', {
      unit: 45,
    });
    http.expectOne(root + '/header-summary').flush(header);
    TestBed.tick();
    const page = harness.routeNativeElement!;
    expect(page.querySelector('h1')?.textContent).toContain('You do not have permission');
    expect(page.querySelector('a')?.textContent).toContain('Go back');
    expect(page.querySelector('a')?.getAttribute('href')).toBe(details);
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
    const reads = harness.routeDebugElement!.injector.get(AccountDetailsReadService);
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

  it('removes the note navigation link immediately on terminal denial', async () => {
    let finishErrorLoad!: (component: typeof ErrorPage) => void;
    const { harness, http, router } = await navigate(account + '/note/add', {
      loadPermissionDenied: () =>
        new Promise((resolve) => {
          finishErrorLoad = resolve;
        }),
    });
    harness.detectChanges();
    const page = harness.routeNativeElement!;
    const back = page.querySelector<HTMLAnchorElement>('a')!;
    back.focus();
    const redirected = firstValueFrom(router.events.pipe(filter((event) => event instanceof NavigationEnd)));
    http.expectOne(root + '/header-summary').flush({ retriable: false }, { status: 403, statusText: 'Forbidden' });
    expect(back.isConnected).toBe(false);
    expect(page.querySelector('a')).toBeNull();
    TestBed.tick();
    expect(document.activeElement).toBe(document.body);
    await vi.waitFor(() => expect(finishErrorLoad).toBeDefined());
    finishErrorLoad(ErrorPage);
    await redirected;
    expect(router.url).toBe('/error/permission-denied');
    http.verify();
  });

  it('keeps the note error message but offers no Retry button', async () => {
    const { harness, http } = await navigate(account + '/note/add');
    http.expectOne(root + '/header-summary').flush({});
    TestBed.tick();
    const page = harness.routeNativeElement!;
    const banner = page.querySelector('#minor-creditor-account-read-error-header');
    expect(banner?.textContent).toContain('There was a problem');
    expect(banner?.querySelector('button, a')).toBeNull();
    expect(page.querySelector('a')?.getAttribute('href')).toBe(details);
    http.verify();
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
    const { harness, http } = await navigate(details, { preload: (http) => enterOverview(http, '"v2"') });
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
      await router.navigateByUrl(account + '/note/add');
      http.expectOne(root + '/header-summary').flush({ ...header, partyId });
      harness.detectChanges();
      expect(harness.routeNativeElement!.querySelector('h1')?.textContent).toContain('Add account note');
      http.expectNone(root);
      http.verify();
    },
  );

  it('opens the real guarded Change placeholder with a fixed same-tab Cancel destination', async () => {
    const { harness, http, router } = await navigate(account + '/creditor/change', {
      preload: async (http) => (await pendingHeader(http)).flush(header),
    });
    expect(router.url).toBe(account + '/creditor/change');
    expect(harness.routeNativeElement!.querySelector('h1')?.textContent).toContain('Change Minor creditor details');
    expect(
      harness.routeNativeElement!.querySelector('#minor-creditor-account-change-return')?.getAttribute('href'),
    ).toBe(details + '#creditor');
    http.expectNone(root);
    http.verify();
  });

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
      expect(harness.routeNativeElement!.querySelector('h1')?.textContent).toContain('Change Minor creditor details');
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

  it.each(['', '/permission-denied'])(
    'keeps the Change return ID current when the %s route is reused',
    async (suffix) => {
      const { harness, http, router } = await navigate(account + '/creditor/change' + suffix, {
        preload: suffix ? undefined : async (http) => (await pendingHeader(http)).flush(header),
      });
      const nextAccount = account.replace('11751', '11752');
      const next = router.navigateByUrl(nextAccount + '/creditor/change' + suffix);
      if (!suffix)
        (await pendingHeader(http, root.replace('11751', '11752'))).flush({ ...header, creditorAccountId: 11752 });
      await next;
      harness.detectChanges();
      expect(
        harness.routeNativeElement!.querySelector('#minor-creditor-account-change-return')?.getAttribute('href'),
      ).toBe(nextAccount + '/details#creditor');
      http.verify();
    },
  );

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
