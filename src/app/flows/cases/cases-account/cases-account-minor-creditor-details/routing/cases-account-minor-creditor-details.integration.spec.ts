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
import { BehaviorSubject, filter, firstValueFrom, of } from 'rxjs';
import { CasesAccountMinorCreditorDetailsComponent } from '../cases-account-minor-creditor-details.component';
import { MinorCreditorAccountDetailsStore } from '../stores/minor-creditor-account-details.store';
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
      unit?: number;
      preload?: (http: HttpTestingController) => void;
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
    TestBed.configureTestingModule({
      providers: [
        provideLocationMocks(),
        provideRouter(
          [
            ...casesAccountDetailsRoutes,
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

  async function navigateWithPreload(router: Router, url: string, preload: () => void) {
    await router.navigateByUrl(url);
    TestBed.tick();
    preload();
  }

  function respond(http: HttpTestingController, summaryVersion = '"v1"') {
    http.expectOne(root + '/header-summary').flush(header, { headers: { ETag: '"v1"' } });
    http.expectOne(root + '/at-a-glance').flush(summary, { headers: { ETag: summaryVersion } });
    TestBed.tick();
  }

  it('renders a signed negative payout with an explicit minus for screen readers', async () => {
    const { harness, http } = await navigate(details, {
      preload: (http) => {
        http.expectOne(root + '/header-summary').flush({ ...header, awaitingPayout: -12.5 });
        http.expectOne(root + '/at-a-glance').flush(summary);
      },
    });
    const payout = harness.routeNativeElement!.querySelector('#minor-creditor-account-payout')!;
    expect(payout.querySelector('[aria-hidden="true"]')?.textContent?.trim()).toBe('-£12.50');
    expect(payout.querySelector('.govuk-visually-hidden')?.textContent?.trim()).toBe('minus £12.50');
    http.verify();
  });

  it('renders live route content from the two mock HTTP responses', async () => {
    const { harness, http } = await navigate(details, {
      preload: (http) => {
        const summaryRead = http.expectOne(root + '/at-a-glance');
        http.expectOne(root + '/header-summary').flush(header);
        expect(TestBed.inject(Router).url).toBe(details);
        expect(document.querySelector('#minor-creditor-account-loading')).not.toBeNull();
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
  ] as const)('does not issue an Minor Creditor read for rejected entry %s', async (url, options, expected) => {
    const { http, router } = await navigate(url, options);
    expect(router.url).toBe(expected);
    http.verify();
  });

  it('waits for a reused component to receive an Minor Creditor ID and keeps actions hidden until user state loads', () => {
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
      preload: (http) => {
        http.expectOne(root + '/header-summary').flush({
          ...header,
          name,
          kind: 'organisation',
          awaitingPayout: 0,
        });
        http.expectOne(root + '/at-a-glance').flush({ ...summary, creditor: { kind: 'organisation', name } });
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
    const { harness, http, router } = await navigate(details + '#creditor', { unit: 45, preload: respond });
    const page = harness.routeNativeElement!;
    const navigation = firstValueFrom(router.events.pipe(filter((event) => event instanceof NavigationEnd)));
    page.querySelector<HTMLAnchorElement>('#minor-creditor-account-add-note')!.click();
    await navigation;
    http.expectOne(root + '/header-summary').flush(header);
    harness.detectChanges();
    expect(harness.routeNativeElement?.querySelector('a')?.getAttribute('href')).toBe(details + '#creditor');

    await navigateWithPreload(router, details, () => respond(http));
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
    'cancels the other preload and follows Permission Denied after a terminal %s response',
    async (resource) => {
      let pending: ReturnType<HttpTestingController['expectOne']> | undefined;
      const sibling = resource === 'header-summary' ? 'at-a-glance' : 'header-summary';
      const { harness, http, router } = await navigate(details, {
        preload: (http) => {
          pending = http.expectOne(root + '/' + sibling);
          http.expectOne(root + '/' + resource).flush({ retriable: false }, { status: 403, statusText: 'Forbidden' });
        },
      });
      await harness.fixture.whenStable();
      harness.detectChanges();
      expect(pending?.cancelled).toBe(true);
      expect(router.url).toBe('/error/permission-denied');
      expect(harness.routeNativeElement?.querySelector('h1')?.textContent).toBe('Error');
      http.verify();
    },
  );

  it('cancels an old Refresh before the next Minor Creditor reads finish', async () => {
    const { harness, http, router } = await navigate(details, { preload: (http) => respond(http, '"v2"') });
    const page = harness.routeNativeElement!;
    page.querySelector<HTMLElement>('#minor-creditor-account-refresh')!.click();
    const oldHeader = http.expectOne(root + '/header-summary');
    const oldSummary = http.expectOne(root + '/at-a-glance');
    const next = details.replace('11751', '11752');
    await router.navigateByUrl(next);
    const nextRoot = root.replace('11751', '11752');
    const nextHeader = http.expectOne(nextRoot + '/header-summary');
    const nextSummary = http.expectOne(nextRoot + '/at-a-glance');
    expect(oldHeader.cancelled).toBe(true);
    expect(oldSummary.cancelled).toBe(true);
    harness.detectChanges();
    expect(page.textContent).toContain('Loading account details');
    expect(page.textContent).not.toContain(header.accountNumber);
    nextHeader.flush({ ...header, creditorAccountId: 11752, accountNumber: 'SECOND' });
    nextSummary.flush({ ...summary, creditorAccountId: 11752 });
    harness.detectChanges();
    expect(router.url).toBe(next);
    expect(page.textContent).toContain('SECOND');
    expect(page.querySelector('a[href="/cases/account/respondent/11999/details"]')).not.toBeNull();
    http.verify();
  });

  it('removes stale tab links before another click can cancel the permission-denied redirect', async () => {
    let finishErrorLoad!: (component: typeof ErrorPage) => void;
    const errorPage = new Promise<typeof ErrorPage>((resolve) => {
      finishErrorLoad = resolve;
    });
    const { harness, http, router } = await navigate(details, {
      loadPermissionDenied: () => errorPage,
      preload: (http) => respond(http, '"v2"'),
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
    harness.detectChanges();
    expect(document.activeElement).toBe(document.body);
    finishErrorLoad(ErrorPage);
    await navigation;

    expect(router.url).toBe('/error/permission-denied');
    expect(pendingHeader.cancelled).toBe(true);
    http.verify();
  });

  it('removes the note Retry and Go back controls immediately on terminal denial', async () => {
    let finishErrorLoad!: (component: typeof ErrorPage) => void;
    const { harness, http, router } = await navigate(account + '/note/add', {
      loadPermissionDenied: () =>
        new Promise((resolve) => {
          finishErrorLoad = resolve;
        }),
    });
    http.expectOne(root + '/header-summary').flush(null);
    harness.detectChanges();
    const page = harness.routeNativeElement!;
    const retry = page.querySelector<HTMLButtonElement>('#minor-creditor-account-retry-header')!;
    retry.focus();
    retry.click();
    const redirected = firstValueFrom(router.events.pipe(filter((event) => event instanceof NavigationEnd)));
    http.expectOne(root + '/header-summary').flush({ retriable: false }, { status: 403, statusText: 'Forbidden' });
    expect(retry.isConnected).toBe(false);
    expect(page.querySelector('a')).toBeNull();
    TestBed.tick();
    expect(document.activeElement).toBe(document.body);
    await vi.waitFor(() => expect(finishErrorLoad).toBeDefined());
    finishErrorLoad(ErrorPage);
    await redirected;
    expect(router.url).toBe('/error/permission-denied');
    http.verify();
  });

  it('restores focus to Retry after another header failure, then to the heading after recovery', async () => {
    const { harness, http } = await navigate(details, {
      preload: (http) => {
        http.expectOne(root + '/header-summary').flush({});
        http.expectOne(root + '/at-a-glance').flush(summary);
      },
    });
    const page = harness.routeNativeElement!;
    const retry = () => page.querySelector<HTMLButtonElement>('#minor-creditor-account-retry-header')!;

    retry().focus();
    retry().click();
    TestBed.tick();
    http.expectOne(root + '/header-summary').flush({});
    TestBed.tick();
    expect(document.activeElement).toBe(retry());

    retry().focus();
    retry().click();
    TestBed.tick();
    http.expectOne(root + '/header-summary').flush(header);
    TestBed.tick();
    expect(document.activeElement).toBe(page.querySelector('h1'));
    http.verify();
  });

  it('focuses the Minor Creditor card after a successful summary retry', async () => {
    const { harness, http } = await navigate(details, {
      preload: (http) => {
        http.expectOne(root + '/header-summary').flush(header);
        http.expectOne(root + '/at-a-glance').flush({});
      },
    });
    const page = harness.routeNativeElement!;
    const retry = page.querySelector<HTMLButtonElement>('#minor-creditor-account-retry-summary')!;
    retry.focus();
    retry.click();
    TestBed.tick();
    http.expectOne(root + '/at-a-glance').flush(summary);
    TestBed.tick();
    expect(document.activeElement).toBe(page.querySelector('#minor-creditor-card-heading'));
    http.verify();
  });

  it('blocks Refresh on an unregistered Minor Creditor tab and refreshes once a tab loader registers', async () => {
    const { harness, http } = await navigate(details + '#creditor', { preload: (http) => respond(http, '"v2"') });
    const page = harness.routeNativeElement!;
    const refresh = page.querySelector<HTMLButtonElement>('#minor-creditor-account-refresh')!;
    expect(refresh.getAttribute('aria-disabled')).toBe('true');
    refresh.click();
    http.expectNone(root + '/header-summary');

    const reload = vi.fn(() => of('"v3"'));
    harness
      .routeDebugElement!.injector.get(MinorCreditorAccountDetailsStore)
      .registerTab({ canRefresh: () => of(true), reload });
    harness.detectChanges();
    refresh.click();
    refresh.click();
    http.expectOne(root + '/header-summary').flush(header, { headers: { ETag: '"v3"' } });
    harness.detectChanges();
    expect(reload).toHaveBeenCalledOnce();
    expect(page.querySelector('#minor-creditor-account-freshness-confirmation')).not.toBeNull();
    http.verify();
  });

  it('keeps a warning and restores Refresh when version tokens still differ', async () => {
    const { harness, http } = await navigate(details, { preload: (http) => respond(http, '"v2"') });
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
    const { harness, http } = await navigate(details, { preload: (http) => respond(http, '"v2"') });
    const page = harness.routeNativeElement!;
    page.querySelector<HTMLButtonElement>('#minor-creditor-account-refresh')!.click();
    const note = page.querySelector<HTMLAnchorElement>('#minor-creditor-account-add-note')!;
    note.focus();
    const headers = { ETag: '"v3"' };
    http.expectOne(root + '/header-summary').flush({ ...header, awaitingPayout: 125.5 }, { headers });
    http.expectOne(root + '/at-a-glance').flush({ ...summary, paymentMethod: 'Cheque' }, { headers });
    TestBed.tick();
    expect(page.querySelector('#minor-creditor-account-payout')?.textContent).toContain('£125.50');
    expect(page.querySelector('#minor-creditor-payment-method')?.textContent).toContain('Cheque');
    expect(document.activeElement).toBe(note);
    const confirmation = page.querySelector('#minor-creditor-account-freshness-confirmation');
    expect(confirmation?.textContent).toContain('Information is up to date');
    confirmation?.querySelector('button')?.click();
    TestBed.tick();
    expect(page.querySelector('#minor-creditor-account-freshness-confirmation')).toBeNull();
    expect(page.querySelector('#minor-creditor-account-freshness-warning')).toBeNull();
    http.verify();
  });
});
