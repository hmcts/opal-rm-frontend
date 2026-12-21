import { HttpInterceptorFn, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { NavigationStart, provideRouter, ResolveStart, Router, Routes } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { accountGuard } from '@hmcts/opal-frontend-common/guards/account';
import { authGuard, REDIRECT_TO_SSO } from '@hmcts/opal-frontend-common/guards/auth';
import { contentDigestInterceptor } from '@hmcts/opal-frontend-common/interceptors/content-digest';
import { httpErrorInterceptor } from '@hmcts/opal-frontend-common/interceptors/http-error';
import { httpRetryInterceptor } from '@hmcts/opal-frontend-common/interceptors/http-retry';
import { sessionContextInterceptor } from '@hmcts/opal-frontend-common/services/session-service';
import { AppInsightsService } from '@hmcts/opal-frontend-common/services/app-insights-service';
import { LaunchDarklyService } from '@hmcts/opal-frontend-common/services/launch-darkly-service';
import { OpalUserService } from '@hmcts/opal-frontend-common/services/opal-user-service';
import type { IOpalUserStateResponse } from '@hmcts/opal-frontend-common/services/opal-user-service/interfaces';
import { OPAL_USER_STATE_MOCK } from '@hmcts/opal-frontend-common/services/opal-user-service/mocks';
import { GlobalStore } from '@hmcts/opal-frontend-common/stores/global';
import type { GlobalStoreType } from '@hmcts/opal-frontend-common/stores/global/types';
import { routing as pagesRouting } from '@routing/pages/pages.routes';
import { filter, firstValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { routes } from './app.routes';
import { ACCOUNT_DETAILS_FLAG } from './flows/cases/cases-account/routing/cases-account-details-root.constant';
import { RELEASE_1C_RM_CREATE_CASE_FILES_FEATURE_FLAG } from './flows/cases/constants/release-1c-rm-create-case-files-feature-flag.constant';
import { RESPONDENT_ACCOUNT_HEADER_MOCK } from './flows/cases/services/opal-maintenance-service/mocks/opal-maintenance-respondent-account.mock';

const dashboard = '/dashboard/cases';
const inputter = '/cases/draft/create-and-manage/tabs';
const checker = '/cases/draft/check-and-validate/tabs';
const publicPage = '/error/permission-denied';
const authUrl = '/sso/authenticated';
const stateUrl = '/api/user-state';
const unauthorized = { status: 401, statusText: 'Unauthorized' };
const unavailable = { status: 503, statusText: 'Service Unavailable' };

function activeAccount(permissionIds = [21, 22], businessUnitId = 44): IOpalUserStateResponse {
  const { user_id, username, name, version } = OPAL_USER_STATE_MOCK;
  const businessUnit = {
    business_unit_id: businessUnitId,
    business_unit_user_id: 'BUU-SYNTHETIC',
    permissions: permissionIds.map((permission_id) => ({
      permission_id,
      permission_name: `Permission ${permission_id}`,
    })),
  };
  return {
    user_id,
    username,
    name,
    version,
    status: 'ACTIVE',
    cache_name: null,
    domains: { maintenance: { business_unit_users: [businessUnit] } },
  };
}

describe('RM browser routing', () => {
  let router: Router;
  let http: HttpTestingController;
  let store: GlobalStoreType;
  let users: OpalUserService;
  let login: ReturnType<typeof vi.fn>;
  let protectedResolverCalls: number;
  let starts: string[];
  let requestsByNavigation: Map<number, string[]>;

  beforeEach(() => {
    login = vi.fn();
    requestsByNavigation = new Map();
    const recordSessionRequests: HttpInterceptorFn = (request, next) => {
      const id = router.currentNavigation()?.id;
      if (id !== undefined && [authUrl, stateUrl].includes(request.url)) {
        requestsByNavigation.set(id, [...(requestsByNavigation.get(id) ?? []), request.url]);
      }
      return next(request);
    };
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        provideHttpClient(
          withInterceptors([
            httpErrorInterceptor,
            sessionContextInterceptor,
            contentDigestInterceptor,
            httpRetryInterceptor,
            recordSessionRequests,
          ]),
        ),
        provideHttpClientTesting(),
        { provide: AppInsightsService, useValue: { logException: vi.fn() } },
        { provide: LaunchDarklyService, useValue: {} },
        { provide: REDIRECT_TO_SSO, useValue: login },
      ],
    });
    router = TestBed.inject(Router);
    http = TestBed.inject(HttpTestingController);
    users = TestBed.inject(OpalUserService);
    vi.spyOn(users, 'getLoggedInUserState');
    store = TestBed.inject(GlobalStore);
    store.setSsoEnabled(false);
    store.setUserStateDomain('maintenance');
    store.setUserStateCacheExpirationMilliseconds(60000);
    store.setFeatureFlags({ [RELEASE_1C_RM_CREATE_CASE_FILES_FEATURE_FLAG]: true, [ACCOUNT_DETAILS_FLAG]: true });

    protectedResolverCalls = 0;
    starts = [];
    router.events.subscribe((event) => {
      if (event instanceof NavigationStart) starts.push(event.url);
      if (event instanceof ResolveStart && /^\/(dashboard|cases)\b/.test(event.urlAfterRedirects)) {
        protectedResolverCalls++;
      }
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    http.expectNone('/sso/logout');
    http.verify();
  });

  async function authenticationRequest() {
    const auth = await vi.waitFor(() => http.expectOne(authUrl));
    http.expectNone(stateUrl);
    expect(users.getLoggedInUserState).not.toHaveBeenCalled();
    expect(protectedResolverCalls).toBe(0);
    return auth;
  }

  async function authenticateAndWaitForState() {
    const auth = await authenticationRequest();
    auth.flush(true);
    const state = await vi.waitFor(() => http.expectOne(stateUrl));
    expect(users.getLoggedInUserState).toHaveBeenCalledTimes(1);
    expect(protectedResolverCalls).toBe(0);
    return state;
  }

  async function visitDrafts(url: string, expectedRequests: number, cold: boolean) {
    const navigation = router.navigateByUrl(url);
    if (cold) {
      const state = await authenticateAndWaitForState();
      state.flush(activeAccount());
    } else {
      const auth = await authenticationRequest();
      auth.flush(true);
    }
    await vi.waitFor(() => expect(protectedResolverCalls).toBe(1));
    const requests = http.match((request) => request.url === '/opal-maintenance-service/draft-casefiles');
    expect(requests).toHaveLength(expectedRequests);
    requests.forEach((request) => request.flush({ count: 0, summaries: [] }));
    expect(await navigation).toBe(true);
    expect(router.url).toBe(url);
    expect(users.getLoggedInUserState).toHaveBeenCalled();
    vi.mocked(users.getLoggedInUserState).mockClear();
    protectedResolverCalls = 0;
  }

  async function mountInputter() {
    const harness = await RouterTestingHarness.create();
    await visitDrafts(inputter, 2, true);
    harness.detectChanges();
    expect(harness.routeNativeElement?.querySelector('#cases-draft-approved-tab')).not.toBeNull();
    requestsByNavigation.clear();
    starts = [];
    return harness;
  }

  it.each([false, true])('lets the auth guard handle expiry on a mounted tab change with SSO %s', async (sso) => {
    store.setSsoEnabled(sso);
    const harness = await mountInputter();
    const target = `${inputter}#approved`;
    const navigation = router.navigateByUrl(target);
    const auth = await authenticationRequest();
    auth.flush(false, unauthorized);
    harness.detectChanges();

    expect(await navigation).toBe(!sso);
    expect(starts).toEqual(sso ? [target] : [target, '/sign-in']);
    expect(router.url).toBe(sso ? inputter : '/sign-in');
    expect(login).toHaveBeenCalledTimes(sso ? 1 : 0);
    expect(store.userState()).toEqual({});
    expect([...requestsByNavigation.values()]).toEqual([[authUrl]]);
    expect(users.getLoggedInUserState).not.toHaveBeenCalled();
    expect(protectedResolverCalls).toBe(0);
  });

  it.each([false, true])('keeps the account guard error on a mounted tab change with SSO %s', async (sso) => {
    store.setSsoEnabled(sso);
    const harness = await mountInputter();
    vi.setSystemTime(Date.now() + 60001);
    const target = `${inputter}#approved`;
    const navigation = router.navigateByUrl(target);
    const state = await authenticateAndWaitForState();
    state.flush('Unauthorized', unauthorized);
    harness.detectChanges();

    expect(await navigation).toBe(true);
    expect(starts).toEqual([target, '/error/internal-server']);
    expect(router.url).toBe('/error/internal-server');
    expect(login).not.toHaveBeenCalled();
    expect(store.userState()).toEqual({});
    expect([...requestsByNavigation.values()]).toEqual([[authUrl, stateUrl]]);
    expect(protectedResolverCalls).toBe(0);
  });

  it('keeps authentication and account guards out of descendant pages', () => {
    function checkChildren(children: Routes) {
      for (const route of children) {
        const guards = [...(route.canActivate ?? []), ...(route.canActivateChild ?? [])];
        expect(guards).not.toContain(authGuard);
        expect(guards).not.toContain(accountGuard);
        checkChildren(route.children ?? []);
      }
    }
    checkChildren(pagesRouting);
  });

  it.each([
    '/',
    dashboard,
    inputter,
    checker,
    '/cases/create-casefile/case-type',
    '/cases/account/respondent/1/details',
    '/cases/account/applicant/1/details',
    '/cases/account/minor-creditor/1/details',
    '/cases/account/major-creditor/1/details',
  ])('blocks account access while authentication is pending and after a 401 on %s', async (url) => {
    const navigation = router.navigateByUrl(url);
    const auth = await authenticationRequest();
    auth.flush(false, unauthorized);
    expect(await navigation).toBe(true);
    expect(router.url).toBe('/sign-in');
    expect(users.getLoggedInUserState).not.toHaveBeenCalled();
    expect(protectedResolverCalls).toBe(0);
    expect(login).not.toHaveBeenCalled();
    expect([...requestsByNavigation.values()]).toEqual([[authUrl]]);
  });

  it.each([{ status: 200, statusText: 'OK' }, unauthorized])('starts SSO once on $status false', async (response) => {
    store.setSsoEnabled(true);
    const navigation = router.navigateByUrl(checker);
    const auth = await authenticationRequest();
    auth.flush(false, response);
    expect(await navigation).toBe(false);
    expect(login).toHaveBeenCalledTimes(1);
    expect(users.getLoggedInUserState).not.toHaveBeenCalled();
    expect(protectedResolverCalls).toBe(0);
  });

  it('checks the landing redirect separately and reuses only the account state', async () => {
    const navigation = router.navigateByUrl('/');
    const state = await authenticateAndWaitForState();
    state.flush(activeAccount());
    const redirectedAuth = await vi.waitFor(() => http.expectOne(authUrl));
    expect(protectedResolverCalls).toBe(0);
    redirectedAuth.flush(true);
    expect(await navigation).toBe(true);
    expect(router.url).toBe(dashboard);
    expect([...requestsByNavigation.values()]).toEqual([[authUrl, stateUrl], [authUrl]]);
  });

  it.each([
    { response: unauthorized, body: false },
    { response: unauthorized, body: 'Unauthorized' },
    { response: unavailable, body: 'Service Unavailable' },
  ])('rejects an initial state $response.status ($body) and allows a fresh retry', async ({ response, body }) => {
    store.setUserState(OPAL_USER_STATE_MOCK);
    const navigation = router.navigateByUrl(dashboard);
    const state = await authenticateAndWaitForState();
    const redirect = firstValueFrom(router.events.pipe(filter((event) => event instanceof NavigationStart)));
    state.flush(body, response);
    expect((await redirect).url).toBe('/error/internal-server');
    expect(await navigation).toBe(true);
    expect(router.url).toBe('/error/internal-server');
    expect(store.userState()).toEqual({});
    expect(store.authenticated()).toBe(true);
    expect(protectedResolverCalls).toBe(0);
    expect(login).not.toHaveBeenCalled();

    vi.mocked(users.getLoggedInUserState).mockClear();
    const retry = router.navigateByUrl(dashboard);
    const freshState = await authenticateAndWaitForState();
    freshState.flush(activeAccount());
    expect(await retry).toBe(true);
    expect(router.url).toBe(dashboard);
    expect([...requestsByNavigation.values()]).toEqual([
      [authUrl, stateUrl],
      [authUrl, stateUrl],
    ]);
  });

  it('checks only authentication on the account-created redirect for a pending account', async () => {
    const navigation = router.navigateByUrl(dashboard);
    const state = await authenticateAndWaitForState();
    state.flush({ ...activeAccount(), status: 'PENDING' });
    const redirectedAuth = await vi.waitFor(() => http.expectOne(authUrl));
    redirectedAuth.flush(true);
    expect(await navigation).toBe(true);
    expect(router.url).toBe('/account-created');
    expect(protectedResolverCalls).toBe(0);
    expect(users.getLoggedInUserState).toHaveBeenCalledTimes(1);
    expect([...requestsByNavigation.values()]).toEqual([[authUrl, stateUrl], [authUrl]]);
  });

  it('shows the service error without an account lookup when authentication returns 503', async () => {
    const navigation = router.navigateByUrl(dashboard);
    const auth = await authenticationRequest();
    auth.flush('Service Unavailable', unavailable);
    expect(await navigation).toBe(true);
    expect(router.url).toBe('/error/internal-server');
    expect(users.getLoggedInUserState).not.toHaveBeenCalled();
    expect(protectedResolverCalls).toBe(0);
    expect(login).not.toHaveBeenCalled();
    http.expectNone(stateUrl);
  });

  it('revalidates both parents on sibling and query changes and clears warm permissions on expiry', async () => {
    await visitDrafts(inputter, 2, true);
    await visitDrafts(checker, 3, false);
    await visitDrafts(`${checker}?page=2`, 0, false);
    expect(TestBed.inject(Title).getTitle()).toBe('OPAL - Review cases');
    expect([...requestsByNavigation.values()]).toEqual([[authUrl, stateUrl], [authUrl], [authUrl]]);
    expect(store.userState().status).toBe('active');

    const navigation = router.navigateByUrl(`${checker}?page=3`);
    const auth = await authenticationRequest();
    auth.flush(false, unauthorized);
    await navigation;
    expect(router.url).toBe('/sign-in');
    expect(store.userState()).toEqual({});
    expect(users.getLoggedInUserState).not.toHaveBeenCalled();
    expect(protectedResolverCalls).toBe(0);
    expect(login).not.toHaveBeenCalled();
  });

  it.each([
    { reason: 'inputter only', account: activeAccount([21]), enabled: true },
    { reason: 'checker in another business unit', account: activeAccount([22], 45), enabled: true },
    { reason: 'disabled release', account: activeAccount(), enabled: false },
  ])('denies checker access before resolving drafts for $reason', async ({ account, enabled }) => {
    store.setFeatureFlags({ [RELEASE_1C_RM_CREATE_CASE_FILES_FEATURE_FLAG]: enabled });
    const navigation = router.navigateByUrl(checker);
    const state = await authenticateAndWaitForState();
    state.flush(account);

    const deniedAuth = await vi.waitFor(() => http.expectOne(authUrl));
    expect(protectedResolverCalls).toBe(0);
    deniedAuth.flush(true);
    expect(await navigation).toBe(true);
    expect(router.url).toBe('/access-denied');
    expect(protectedResolverCalls).toBe(0);
    expect([...requestsByNavigation.values()]).toEqual([[authUrl, stateUrl], [authUrl]]);
  });

  it('shows the service error when the initial permission check is blocked before dispatch', async () => {
    const navigation = router.navigateByUrl(inputter);
    const state = await authenticateAndWaitForState();
    state.flush(activeAccount(), { headers: { 'X-OPAL-User-State-Cache-TTL-Ms': '0' } });
    const permission = await vi.waitFor(() => http.expectOne(stateUrl));
    permission.flush({}, { ...unavailable, headers: { 'X-Opal-Session': 'unavailable' } });

    await vi.waitFor(() => expect(router.url).toBe('/error/internal-server'));
    await navigation;
    expect(protectedResolverCalls).toBe(0);
    expect(login).not.toHaveBeenCalled();
    http.expectNone(authUrl);
  });

  it.each([checker, '/dashboard', dashboard])(
    'keeps the mounted tab if permissions cannot refresh on %s',
    async (target) => {
      await mountInputter();
      users.clearUserStateCache();
      const navigation = router.navigateByUrl(target);
      const state = await authenticateAndWaitForState();
      state.flush(activeAccount(), { headers: { 'X-OPAL-User-State-Cache-TTL-Ms': '0' } });
      const permission = await vi.waitFor(() => http.expectOne(stateUrl));
      permission.flush({}, { ...unavailable, headers: { 'X-Opal-Session': 'unavailable' } });

      await vi.waitFor(() => expect(router.currentNavigation()).toBeNull());
      expect(await navigation).toBe(false);
      expect(router.url).toBe(inputter);
      expect(store.bannerError().error).toBe(true);
      expect(store.authenticated()).toBe(true);
      expect(protectedResolverCalls).toBe(0);
      http.expectNone(authUrl);
    },
  );

  it('denies a failed draft permission lookup after the account expires and rechecks access-denied', async () => {
    const navigation = router.navigateByUrl(inputter);
    const state = await authenticateAndWaitForState();
    state.flush(activeAccount(), { headers: { 'X-OPAL-User-State-Cache-TTL-Ms': '0' } });
    const permission = await vi.waitFor(() => http.expectOne(stateUrl));
    permission.flush('Unauthorized', unauthorized);
    const deniedAuth = await vi.waitFor(() => http.expectOne(authUrl));
    expect(protectedResolverCalls).toBe(0);
    http.expectNone(stateUrl);
    deniedAuth.flush(true);
    const deniedState = await vi.waitFor(() => http.expectOne(stateUrl));
    deniedState.flush(activeAccount());
    expect(await navigation).toBe(true);
    expect(router.url).toBe('/access-denied');
    expect(protectedResolverCalls).toBe(0);
    expect(login).not.toHaveBeenCalled();
    expect([...requestsByNavigation.values()]).toEqual([
      [authUrl, stateUrl, stateUrl],
      [authUrl, stateUrl],
    ]);
  });

  it('cancels pending authentication when a public navigation supersedes it', async () => {
    const navigation = router.navigateByUrl(checker);
    const auth = await authenticationRequest();
    await router.navigateByUrl(publicPage);
    expect(await navigation).toBe(false);
    expect(auth.cancelled).toBe(true);
    expect(router.url).toBe(publicPage);
    expect(users.getLoggedInUserState).not.toHaveBeenCalled();
    expect(protectedResolverCalls).toBe(0);
    expect(login).not.toHaveBeenCalled();
  });

  it.each([200, 401])('ignores a late shared state response (%s) after invalidation', async (status) => {
    const navigation = router.navigateByUrl(inputter);
    const state = await authenticateAndWaitForState();
    await router.navigateByUrl(publicPage);
    expect(await navigation).toBe(false);
    users.clearUserStateCache();
    expect(state.cancelled).toBe(false);
    if (status === 401) {
      state.flush('Unauthorized', unauthorized);
    } else {
      state.flush(activeAccount());
    }
    expect(router.url).toBe(publicPage);
    expect(store.userState()).toEqual({});
    expect(protectedResolverCalls).toBe(0);
    expect(login).not.toHaveBeenCalled();
  });

  it('shows respondent recovery after a denied read from the approved tab', async () => {
    const harness = await RouterTestingHarness.create();
    const origin = `${inputter}#approved`;
    await visitDrafts(origin, 2, true);
    const navigation = router.navigateByUrl('/cases/account/respondent/1/details');
    const auth = await authenticationRequest();
    auth.flush(true);
    const base = '/opal-maintenance-service/respondent-accounts/1';
    const header = await vi.waitFor(() => http.expectOne(`${base}/header-summary`));
    header.flush({ ...RESPONDENT_ACCOUNT_HEADER_MOCK, respondentAccountId: 1 });
    const summary = await vi.waitFor(() => http.expectOne(`${base}/at-a-glance`));
    summary.flush({ retriable: false }, { status: 403, statusText: 'Forbidden' });
    expect(await navigation).toBe(false);
    await vi.waitFor(() => expect(router.url).toBe(publicPage));
    harness.detectChanges();
    expect(harness.routeNativeElement?.querySelector('#respondent-account-denied-go-back')?.getAttribute('href')).toBe(
      origin,
    );
    expect([...requestsByNavigation.values()]).toEqual([[authUrl, stateUrl], [authUrl]]);
  });

  it('shows the public permission error without respondent recovery on fresh entry', async () => {
    const harness = await RouterTestingHarness.create(publicPage);
    expect(harness.routeNativeElement?.querySelector('h1')?.textContent).toBe('You do not have permission for this');
    expect(harness.routeNativeElement?.querySelector('#respondent-account-denied-go-back')).toBeNull();
    expect(requestsByNavigation.size).toBe(0);
  });
});
