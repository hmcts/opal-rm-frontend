import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideLocationMocks } from '@angular/common/testing';
import { Component, provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, withRouterConfig } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { contentDigestInterceptor } from '@hmcts/opal-frontend-common/interceptors/content-digest';
import { httpErrorInterceptor } from '@hmcts/opal-frontend-common/interceptors/http-error';
import { httpRetryInterceptor } from '@hmcts/opal-frontend-common/interceptors/http-retry';
import { AppInsightsService } from '@hmcts/opal-frontend-common/services/app-insights-service';
import { AuthService } from '@hmcts/opal-frontend-common/services/auth-service';
import { OpalUserService } from '@hmcts/opal-frontend-common/services/opal-user-service';
import { OPAL_USER_STATE_MOCK } from '@hmcts/opal-frontend-common/services/opal-user-service/mocks';
import { GlobalStore } from '@hmcts/opal-frontend-common/stores/global';
import { of } from 'rxjs';
import { casesAccountDetailsRoutes } from '../../routing/cases-account-details.routes';
import {
  MAJOR_CREDITOR_ACCOUNT_AT_A_GLANCE_MOCK as summary,
  MAJOR_CREDITOR_ACCOUNT_HEADER_MOCK as header,
} from '../../../../services/opal-maintenance-service/mocks/opal-maintenance-major-creditor-account.mock';

@Component({ selector: 'app-test-error', template: '<h1>Error</h1>' })
class ErrorPage {}

describe('Major Creditor account navigation and display', () => {
  const root = '/opal-maintenance-service/major-creditor-accounts/11753';
  const account = '/cases/account/major-creditor/11753';
  const details = account + '/details';

  async function navigate(
    url: string,
    options: {
      enabled?: boolean;
      search?: boolean;
      unit?: number;
      preload?: (http: HttpTestingController) => Promise<void> | void;
    } = {},
  ) {
    const user = structuredClone(OPAL_USER_STATE_MOCK);
    user.status = 'active';
    const baseUnit = user.business_unit_users[0];
    user.business_unit_users = [
      {
        ...baseUnit,
        business_unit_id: options.unit ?? 44,
        permissions:
          options.search === false ? [] : [{ permission_id: 6, permission_name: 'Search and view accounts' }],
      },
    ];
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        provideLocationMocks(),
        provideRouter(
          [
            ...casesAccountDetailsRoutes,
            { path: 'origin', component: ErrorPage },
            { path: 'access-denied', component: ErrorPage },
            { path: 'rejected-navigation', canActivate: [() => false], component: ErrorPage },
            { path: 'error/internal-server', component: ErrorPage },
            {
              path: 'error/permission-denied',
              component: ErrorPage,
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
    TestBed.tick();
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
    const payout = harness.routeNativeElement!.querySelector('#major-creditor-account-payout')!;
    expect(payout.querySelector('[aria-hidden="true"]')?.textContent?.trim()).toBe('-£12.50');
    expect(payout.querySelector('.govuk-visually-hidden')?.textContent?.trim()).toBe('minus £12.50');
    http.verify();
  });

  it('keeps At a glance read-only on direct entry with #creditor', async () => {
    const { harness, http, router } = await navigate(details + '#creditor', {
      preload: async (http) => {
        const global = TestBed.inject(GlobalStore);
        const user = structuredClone(global.userState());
        user.business_unit_users[0].permissions.push(
          { permission_id: 7, permission_name: 'Account Maintenance' },
          { permission_id: 32, permission_name: 'Notes' },
        );
        global.setUserState(user);
        await enterOverview(http);
      },
    });
    const page = harness.routeNativeElement!;
    expect(router.routerState.snapshot.root.fragment).toBe('creditor');
    expect(page.querySelector('#major-creditor-account-tabs [aria-current="page"]')?.textContent?.trim()).toBe(
      'At a glance',
    );
    expect(page.querySelector('#major-creditor-payment-method')?.textContent).toContain(summary.paymentMethod);
    expect(page.textContent).not.toContain('Change');
    expect(page.textContent).not.toContain('Add account note');
    http.expectNone(root);
    http.verify();
  });

  it('requires Header before opening Details and shows loading while Summary is pending', async () => {
    const { harness, http } = await navigate(details, {
      preload: async (http) => {
        const headerRead = await pendingHeader(http);
        http.expectNone(root + '/at-a-glance');
        expect(document.querySelector('app-cases-account-major-creditor-details')).toBeNull();
        headerRead.flush(header);
        const summaryRead = await vi.waitFor(() => http.expectOne(root + '/at-a-glance'));
        TestBed.tick();
        const page = document.querySelector('app-cases-account-major-creditor-details')!;
        expect(page.textContent).toContain('Loading account details');
        expect(page.textContent).not.toContain(header.accountNumber);
        summaryRead.flush(summary);
      },
    });
    const page = harness.routeNativeElement!;
    expect(page.querySelector('h1')?.textContent).toContain('Example Support Agency');
    expect(page.textContent).not.toContain('Loading account details');
    expect(page.querySelector('#major-creditor-account-payout')?.textContent).toContain('£360.00');
    expect(page.textContent).not.toContain('Add account note');
    expect(page.textContent).toContain('Poland');
    http.verify();
  });

  it.each([
    [details, { enabled: false }, '/access-denied'],
    [details, { search: false }, '/error/permission-denied'],
    [details.replace('11753', 'invalid'), {}, '/error/internal-server'],
    [details.replace('11753', '9007199254740992'), {}, '/error/internal-server'],
  ] as const)('does not issue a Major Creditor read for rejected entry %s', async (url, options, expected) => {
    const { http, router } = await navigate(url, options);
    expect(router.url).toBe(expected);
    http.verify();
  });

  it.each(['header-summary', 'at-a-glance'])(
    'follows Permission Denied after a terminal %s response',
    async (resource) => {
      const { harness, http, router } = await navigate(details, {
        unit: 45,
        preload: async (http) => {
          const heading = await pendingHeader(http);
          if (resource === 'header-summary') {
            heading.flush({ retriable: false }, { status: 403, statusText: 'Forbidden' });
          } else {
            heading.flush(header);
            (await vi.waitFor(() => http.expectOne(root + '/at-a-glance'))).flush(
              { retriable: false },
              { status: 403, statusText: 'Forbidden' },
            );
          }
        },
      });
      await harness.fixture.whenStable();
      harness.detectChanges();
      expect(router.url).toBe('/error/permission-denied');
      expect(harness.routeNativeElement?.querySelector('h1')?.textContent).toBe('Error');
      http.expectNone(root + '/at-a-glance');
      http.verify();
    },
  );

  it('cancels an outstanding refresh before the destination Header resolves', async () => {
    const { router, http, harness } = await navigate(details, { preload: (http) => enterOverview(http, '"v2"') });
    harness.routeNativeElement!.querySelector<HTMLElement>('#major-creditor-account-refresh')!.click();
    const oldHeader = http.expectOne(root + '/header-summary');
    const oldSummary = http.expectOne(root + '/at-a-glance');
    const nextId = 11754;
    const nextDetails = details.replace('11753', String(nextId));
    const nextRoot = root.replace('11753', String(nextId));
    const navigation = router.navigateByUrl(nextDetails);
    const nextHeader = await pendingHeader(http, nextRoot);
    http.expectNone(nextRoot + '/at-a-glance');
    expect(oldHeader.cancelled).toBe(true);
    expect(oldSummary.cancelled).toBe(true);
    expect(() => oldHeader.flush({ retriable: false }, { status: 500, statusText: 'Server Error' })).toThrow(
      'Cannot flush a cancelled request',
    );
    nextHeader.flush({ ...header, creditorAccountId: nextId, organisationName: 'Second Agency' });
    await navigation;
    const nextSummary = http.expectOne(nextRoot + '/at-a-glance');
    TestBed.tick();
    expect(router.url).toBe(nextDetails);
    expect(harness.routeNativeElement?.textContent).not.toContain(header.accountNumber);
    nextSummary.flush({ ...summary, creditorAccountId: nextId, organisationName: 'Second Agency' });
    harness.detectChanges();
    expect(router.url).toBe(nextDetails);
    expect(harness.routeNativeElement?.querySelector('h1')?.textContent).toContain('Second Agency');
    expect(harness.routeNativeElement?.querySelector('#major-creditor-account-freshness-warning')).toBeNull();
    http.verify();
  });

  it('resumes a pending Summary if navigation is rejected without rereading Header', async () => {
    const { router, http, harness } = await navigate(details, {
      preload: async (http) => {
        (await pendingHeader(http)).flush(header);
      },
    });
    const oldSummary = http.expectOne(root + '/at-a-glance');
    expect(await router.navigateByUrl('/rejected-navigation')).toBe(false);
    expect(oldSummary.cancelled).toBe(true);
    expect(router.url).toBe(details);
    http.expectNone(root + '/header-summary');
    http.expectOne(root + '/at-a-glance').flush(summary);
    TestBed.tick();
    expect(harness.routeNativeElement?.querySelector('h1')?.textContent).toContain(header.organisationName);
    http.verify();
  });

  it.each(['header-summary', 'at-a-glance'])('recovers a malformed %s by reopening the account', async (resource) => {
    const { harness, http, router } = await navigate(details, {
      preload: async (http) => {
        (await pendingHeader(http)).flush(resource === 'header-summary' ? {} : header);
        if (resource === 'at-a-glance') {
          (await vi.waitFor(() => http.expectOne(root + '/at-a-glance'))).flush({});
        }
      },
    });
    if (resource === 'header-summary') {
      expect(router.url).not.toBe(details);
      expect(harness.routeNativeElement).toBeNull();
      expect(TestBed.inject(GlobalStore).bannerError().error).toBe(true);
    } else {
      expect(
        harness.routeNativeElement?.querySelector('#major-creditor-account-read-error-summary')?.textContent,
      ).toContain('There was a problem');
      expect(harness.routeNativeElement?.querySelector('button, [id*="retry"]')).toBeNull();
    }
    await router.navigateByUrl('/origin');
    await navigateWithPreload(router, details, () => enterOverview(http));
    expect(harness.routeNativeElement?.querySelector('h1')?.textContent).toContain(header.organisationName);
    expect(harness.routeNativeElement?.textContent).toContain('Poland');
    expect(harness.routeNativeElement?.querySelector('#major-creditor-account-read-error-summary')).toBeNull();
    http.verify();
  });

  it('reads the first creditor again when returning before the second Summary loads', async () => {
    const { router, http, harness } = await navigate(details, { preload: (http) => enterOverview(http, '"v2"') });
    const nextRoot = root.replace('11753', '11754');
    await navigateWithPreload(router, details.replace('11753', '11754'), async () => {
      (await pendingHeader(http, nextRoot)).flush({ ...header, creditorAccountId: 11754 });
    });
    const nextSummary = http.expectOne(nextRoot + '/at-a-glance');
    await navigateWithPreload(router, details, async () => {
      (await pendingHeader(http)).flush({ ...header, awaitingPayout: 125.5 }, { headers: { ETag: '"v3"' } });
    });
    harness.detectChanges();
    expect(nextSummary.cancelled).toBe(true);
    const page = harness.routeNativeElement!;
    expect(page.textContent).toContain('Loading account details');
    expect(page.textContent).not.toContain(header.accountNumber);
    expect(page.querySelector('#major-creditor-account-freshness-warning')).toBeNull();
    http.expectOne(root + '/at-a-glance').flush(summary, { headers: { ETag: '"v3"' } });
    TestBed.tick();
    expect(page.querySelector('#major-creditor-account-payout')?.textContent).toContain('£125.50');
    expect(page.querySelector('#major-creditor-account-freshness-warning')).toBeNull();
    http.verify();
  });

  it('keeps Refresh available and focused after navigation is rejected during Refresh', async () => {
    const { router, http, harness } = await navigate(details, { preload: (http) => enterOverview(http, '"v2"') });
    const refresh = () =>
      harness.routeNativeElement?.querySelector<HTMLButtonElement>('#major-creditor-account-refresh');
    refresh()!.focus();
    refresh()!.click();
    const pendingHeader = http.expectOne(root + '/header-summary');
    const pendingSummary = http.expectOne(root + '/at-a-glance');

    expect(await router.navigateByUrl('/rejected-navigation')).toBe(false);
    TestBed.tick();
    expect(pendingHeader.cancelled).toBe(true);
    expect(pendingSummary.cancelled).toBe(true);
    expect(router.url).toBe(details);
    expect(harness.routeNativeElement?.textContent).toContain(header.accountNumber);
    expect(harness.routeNativeElement?.textContent).not.toContain('Loading account details');
    expect(document.activeElement, 'focus returns to the control the user was on').toBe(refresh());

    refresh()!.click();
    const headers = { ETag: '"v3"' };
    http.expectOne(root + '/header-summary').flush({ ...header, awaitingPayout: 125.5 }, { headers });
    http.expectOne(root + '/at-a-glance').flush(summary, { headers });
    TestBed.tick();
    expect(harness.routeNativeElement?.querySelector('#major-creditor-account-payout')?.textContent).toContain(
      '£125.50',
    );
    expect(harness.routeNativeElement?.textContent).toContain('Information is up to date');
    http.verify();
  });

  it('keeps Refresh usable after rejected navigation without a focused control', async () => {
    const { router, http, harness } = await navigate(details, { preload: (http) => enterOverview(http, '"v2"') });
    (document.activeElement as HTMLElement).blur();
    harness.routeNativeElement!.querySelector<HTMLElement>('#major-creditor-account-refresh')!.click();
    const pending = [http.expectOne(root + '/header-summary'), http.expectOne(root + '/at-a-glance')];
    expect(await router.navigateByUrl('/rejected-navigation')).toBe(false);
    TestBed.tick();
    expect(pending.every((request) => request.cancelled)).toBe(true);
    expect(document.activeElement).toBe(document.body);
    const refresh = harness.routeNativeElement!.querySelector<HTMLElement>('#major-creditor-account-refresh')!;
    expect(refresh.getAttribute('aria-disabled')).not.toBe('true');
    refresh.click();
    respond(http);
    expect(harness.routeNativeElement?.textContent).toContain(header.organisationName);
    http.verify();
  });

  it('retains a failed Summary banner after rejected navigation', async () => {
    const { harness, http, router } = await navigate(details, {
      preload: async (http) => {
        (await pendingHeader(http)).flush(header);
        (await vi.waitFor(() => http.expectOne(root + '/at-a-glance'))).flush({});
      },
    });
    expect(await router.navigateByUrl('/rejected-navigation')).toBe(false);
    TestBed.tick();
    expect(router.url).toBe(details);
    const error = harness.routeNativeElement?.querySelector('#major-creditor-account-read-error-summary');
    expect(error?.textContent).toContain('There was a problem');
    expect(error?.querySelector('button, a')).toBeNull();
    http.verify();
  });

  it('keeps Major Creditor read errors between the shared header and tabs after a failed Refresh', async () => {
    const { harness, http } = await navigate(details, { preload: (http) => enterOverview(http, '"v2"') });
    const page = harness.routeNativeElement!;
    page.querySelector<HTMLElement>('#major-creditor-account-refresh')!.click();
    http.expectOne(root + '/header-summary').flush(null, { status: 204, statusText: 'No Content' });
    http.expectOne(root + '/at-a-glance').flush(null, { status: 204, statusText: 'No Content' });
    TestBed.tick();

    expect(page.querySelectorAll('app-cases-account-summary-header')).toHaveLength(1);
    const elements = page.querySelectorAll(
      'header#major-creditor-account-header, #major-creditor-account-read-error-header, #major-creditor-account-read-error-summary, nav#major-creditor-account-tabs',
    );
    expect(Array.from(elements, (element) => element.id)).toEqual([
      'major-creditor-account-header',
      'major-creditor-account-read-error-header',
      'major-creditor-account-read-error-summary',
      'major-creditor-account-tabs',
    ]);
    expect(page.querySelector('app-cases-account-summary-header app-account-details-read-error')).toBeNull();
    http.verify();
  });

  it('keeps a warning and restores Refresh when version tokens still differ', async () => {
    const { harness, http } = await navigate(details, { preload: (http) => enterOverview(http, '"v2"') });
    const page = harness.routeNativeElement!;
    const refresh = page.querySelector<HTMLButtonElement>('#major-creditor-account-refresh')!;
    refresh.focus();
    refresh.click();
    refresh.blur();
    harness.detectChanges();
    respond(http, '"v2"');
    expect(document.activeElement).toBe(refresh);
    expect(page.querySelector('#major-creditor-account-freshness-confirmation')).toBeNull();
    http.verify();
  });

  it.each(['missing version', 'failed response'])(
    'keeps the warning and avoids a duplicate refresh on %s',
    async (failure) => {
      const { harness, http } = await navigate(details, { preload: (http) => enterOverview(http, '"older"') });
      const page = harness.routeNativeElement!;
      const refresh = page.querySelector<HTMLButtonElement>('#major-creditor-account-refresh')!;
      refresh.click();
      refresh.click();
      http.expectOne(root + '/header-summary').flush(header, { headers: { ETag: '"current"' } });
      http.expectOne(root + '/at-a-glance').flush(failure === 'failed response' ? {} : { ...summary, address: null });
      TestBed.tick();
      expect(page.querySelector('#major-creditor-account-freshness-warning')).not.toBeNull();
      expect(page.querySelector('#major-creditor-account-freshness-confirmation')).toBeNull();
      if (failure === 'failed response')
        expect(page.querySelector('#major-creditor-account-read-error-summary')?.textContent).toContain(
          'There was a problem',
        );
      else
        expect(page.querySelector('#major-creditor-card-heading')?.closest('section')?.textContent).toContain(
          'No data',
        );
      http.verify();
    },
  );

  it('removes a previously visible account immediately after access is denied during refresh', async () => {
    const { harness, http, router } = await navigate(details, { preload: (http) => enterOverview(http, '"older"') });
    const page = harness.routeNativeElement!;
    page.querySelector<HTMLButtonElement>('#major-creditor-account-refresh')!.click();
    const pending = http.expectOne(root + '/header-summary');
    http.expectOne(root + '/at-a-glance').flush({ retriable: false }, { status: 403, statusText: 'Forbidden' });
    expect(pending.cancelled).toBe(true);
    expect(page.textContent).not.toContain(header.accountNumber);
    TestBed.tick();
    await harness.fixture.whenStable();
    expect(router.url).toBe('/error/permission-denied');
    http.verify();
  });

  it('reloads both reads and dismisses a matching refresh confirmation', async () => {
    const { harness, http } = await navigate(details, { preload: (http) => enterOverview(http, '"v2"') });
    const page = harness.routeNativeElement!;
    page.querySelector<HTMLButtonElement>('#major-creditor-account-refresh')!.click();
    const heading = page.querySelector<HTMLHeadingElement>('h1')!;
    heading.focus();
    const headers = { ETag: '"v3"' };
    http.expectOne(root + '/header-summary').flush({ ...header, awaitingPayout: 125.5 }, { headers });
    http.expectOne(root + '/at-a-glance').flush({ ...summary, paymentMethod: 'Cheque' }, { headers });
    TestBed.tick();
    expect(page.querySelector('#major-creditor-account-payout')?.textContent).toContain('£125.50');
    expect(page.querySelector('#major-creditor-payment-method')?.textContent).toContain('Cheque');
    expect(document.activeElement).toBe(heading);
    const confirmation = page.querySelector('#major-creditor-account-freshness-confirmation');
    expect(confirmation?.textContent).toContain('Information is up to date');
    confirmation?.querySelector('button')?.click();
    TestBed.tick();
    expect(page.querySelector('#major-creditor-account-freshness-confirmation')).toBeNull();
    expect(page.querySelector('#major-creditor-account-freshness-warning')).toBeNull();
    http.verify();
  });
});
