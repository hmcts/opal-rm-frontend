import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideLocationMocks } from '@angular/common/testing';
import { Component } from '@angular/core';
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
} from '../../../services/opal-maintenance-service/mocks/opal-maintenance-major-creditor-account.mock';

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
      preload?: (http: HttpTestingController) => void;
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
        provideLocationMocks(),
        provideRouter(
          [
            ...casesAccountDetailsRoutes,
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
    await harness.navigateByUrl(url);
    options.preload?.(http);
    TestBed.tick();
    return { harness, http, router };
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
    const payout = harness.routeNativeElement!.querySelector('#major-creditor-account-payout')!;
    expect(payout.querySelector('[aria-hidden="true"]')?.textContent?.trim()).toBe('-£12.50');
    expect(payout.querySelector('.govuk-visually-hidden')?.textContent?.trim()).toBe('minus £12.50');
    http.verify();
  });

  it('shows loading while the guarded parallel reads are pending, then renders the account', async () => {
    const { harness, http } = await navigate(details, {
      preload: (http) => {
        const summaryRead = http.expectOne(root + '/at-a-glance');
        http.expectOne(root + '/header-summary').flush(header);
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
    'cancels the other preload and follows Permission Denied after a terminal %s response',
    async (resource) => {
      let pending: ReturnType<HttpTestingController['expectOne']> | undefined;
      const sibling = resource === 'header-summary' ? 'at-a-glance' : 'header-summary';
      const { harness, http, router } = await navigate(details, {
        unit: 45,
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

  it('cancels an outstanding refresh when direct entry switches to another creditor', async () => {
    const { router, http, harness } = await navigate(details, { preload: (http) => respond(http, '"v2"') });
    harness.routeNativeElement!.querySelector<HTMLButtonElement>('#major-creditor-account-refresh')!.click();
    const oldHeader = http.expectOne(root + '/header-summary');
    const oldSummary = http.expectOne(root + '/at-a-glance');
    const nextId = 11754;
    const nextDetails = details.replace('11753', String(nextId));
    const navigation = router.navigateByUrl(nextDetails);
    await navigation;
    const nextRoot = root.replace('11753', String(nextId));
    const nextHeader = http.expectOne(nextRoot + '/header-summary');
    const nextSummary = http.expectOne(nextRoot + '/at-a-glance');
    // A cancelled request cannot deliver a late terminal error to the redirect interceptor.
    expect(oldHeader.cancelled).toBe(true);
    expect(oldSummary.cancelled).toBe(true);
    expect(() => oldHeader.flush({ retriable: false }, { status: 500, statusText: 'Server Error' })).toThrow(
      'Cannot flush a cancelled request',
    );
    TestBed.tick();
    expect(router.url).toBe(nextDetails);
    expect(harness.routeNativeElement?.textContent).not.toContain(header.accountNumber);
    nextHeader.flush({ ...header, creditorAccountId: nextId, organisationName: 'Second Agency' });
    nextSummary.flush({ ...summary, creditorAccountId: nextId, organisationName: 'Second Agency' });
    harness.detectChanges();
    expect(router.url).toBe(nextDetails);
    expect(harness.routeNativeElement?.querySelector('h1')?.textContent).toContain('Second Agency');
    expect(harness.routeNativeElement?.querySelector('#major-creditor-account-freshness-warning')).toBeNull();
    http.verify();
  });

  it('resumes the pending account load if navigation is rejected', async () => {
    const { router, http, harness } = await navigate(details);
    const oldHeader = http.expectOne(root + '/header-summary');
    const oldSummary = http.expectOne(root + '/at-a-glance');

    expect(await router.navigateByUrl('/rejected-navigation')).toBe(false);
    expect(oldHeader.cancelled).toBe(true);
    expect(oldSummary.cancelled).toBe(true);
    expect(router.url).toBe(details);

    respond(http);
    expect(harness.routeNativeElement?.querySelector('h1')?.textContent).toContain(header.organisationName);
    http.verify();
  });

  it.each(['header', 'summary'] as const)('restores %s Retry after navigation is rejected', async (kind) => {
    const failedRead = root + (kind === 'header' ? '/header-summary' : '/at-a-glance');
    const { harness, http, router } = await navigate(details, {
      preload: (http) => {
        http.expectOne(root + '/header-summary').flush(kind === 'header' ? {} : header);
        http.expectOne(root + '/at-a-glance').flush(kind === 'summary' ? {} : summary);
      },
    });
    const retry = () =>
      harness.routeNativeElement?.querySelector<HTMLButtonElement>('#major-creditor-account-retry-' + kind);

    retry()!.click();
    const pending = http.expectOne(failedRead);
    expect(await router.navigateByUrl('/rejected-navigation')).toBe(false);
    expect(pending.cancelled).toBe(true);
    expect(router.url).toBe(details);
    TestBed.tick();
    http.expectNone(failedRead);
    expect(retry(), 'Retry remains available on the current account').not.toBeNull();

    retry()!.click();
    http.expectOne(failedRead).flush(kind === 'header' ? header : summary);
    TestBed.tick();
    expect(retry()).toBeNull();
    expect(harness.routeNativeElement?.textContent).toContain(kind === 'header' ? header.accountNumber : 'Poland');
    http.verify();
  });

  it('reads the first creditor again when the user returns before the second one loads', async () => {
    const { router, http, harness } = await navigate(details, { preload: (http) => respond(http, '"v2"') });
    const nextRoot = root.replace('11753', '11754');
    await router.navigateByUrl(details.replace('11753', '11754'));
    const nextHeader = http.expectOne(nextRoot + '/header-summary');
    const nextSummary = http.expectOne(nextRoot + '/at-a-glance');

    await router.navigateByUrl(details);
    harness.detectChanges();
    expect(nextHeader.cancelled).toBe(true);
    expect(nextSummary.cancelled).toBe(true);
    const page = harness.routeNativeElement!;
    expect(page.textContent).toContain('Loading account details');
    expect(page.textContent).not.toContain(header.accountNumber);
    expect(page.querySelector('#major-creditor-account-freshness-warning')).toBeNull();

    http.expectOne(root + '/header-summary').flush({ ...header, awaitingPayout: 125.5 }, { headers: { ETag: '"v3"' } });
    http.expectOne(root + '/at-a-glance').flush(summary, { headers: { ETag: '"v3"' } });
    TestBed.tick();
    expect(page.querySelector('#major-creditor-account-payout')?.textContent).toContain('£125.50');
    expect(page.querySelector('#major-creditor-account-freshness-warning')).toBeNull();
    http.verify();
  });

  it('keeps Refresh available and focused after navigation is rejected during Refresh', async () => {
    const { router, http, harness } = await navigate(details, { preload: (http) => respond(http, '"v2"') });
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

  it('restores focus to Retry after another header failure, then to the heading after recovery', async () => {
    const { harness, http } = await navigate(details, {
      preload: (http) => {
        http.expectOne(root + '/header-summary').flush({});
        http.expectOne(root + '/at-a-glance').flush(summary);
      },
    });
    const page = harness.routeNativeElement!;
    const retry = () => page.querySelector<HTMLButtonElement>('#major-creditor-account-retry-header')!;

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

  it('focuses the Major Creditor card after a successful summary retry', async () => {
    const { harness, http } = await navigate(details, {
      preload: (http) => {
        http.expectOne(root + '/header-summary').flush(header);
        http.expectOne(root + '/at-a-glance').flush({});
      },
    });
    const page = harness.routeNativeElement!;
    const retry = page.querySelector<HTMLButtonElement>('#major-creditor-account-retry-summary')!;
    retry.focus();
    retry.click();
    TestBed.tick();
    http.expectOne(root + '/at-a-glance').flush(summary);
    TestBed.tick();
    expect(document.activeElement).toBe(page.querySelector('#major-creditor-card-heading'));
    http.verify();
  });

  it('keeps a warning and restores Refresh when version tokens still differ', async () => {
    const { harness, http } = await navigate(details, { preload: (http) => respond(http, '"v2"') });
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
      const { harness, http } = await navigate(details, { preload: (http) => respond(http, '"older"') });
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
        expect(page.querySelector('#major-creditor-account-retry-summary')).not.toBeNull();
      else
        expect(page.querySelector('#major-creditor-card-heading')?.closest('section')?.textContent).toContain(
          'No data',
        );
      http.verify();
    },
  );

  it('removes a previously visible account immediately after access is denied during refresh', async () => {
    const { harness, http, router } = await navigate(details, { preload: (http) => respond(http, '"older"') });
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
    const { harness, http } = await navigate(details, { preload: (http) => respond(http, '"v2"') });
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
