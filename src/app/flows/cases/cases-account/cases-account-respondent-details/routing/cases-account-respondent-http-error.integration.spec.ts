import { RESPONDENT_EDIT_PARTY_MOCK } from '../../../../services/opal-maintenance-service/mocks/opal-maintenance-respondent-edit.mock';
import { OpalMaintenanceService } from '../../../../services/opal-maintenance-service/opal-maintenance.service';
import { RESPONDENT_AUTHORITY_MOCKS as authorityMocks } from '../../../../services/opal-maintenance-service/mocks/opal-maintenance-respondent-authority.mock';
import { RESPONDENT_ACCOUNT_PARTY_MOCK } from '../../../../services/opal-maintenance-service/mocks/opal-maintenance-respondent-party.mock';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideLocationMocks } from '@angular/common/testing';
import { Component, provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { NavigationEnd, provideRouter, ResolveStart, Router, withRouterConfig } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { contentDigestInterceptor } from '@hmcts/opal-frontend-common/interceptors/content-digest';
import { httpErrorInterceptor } from '@hmcts/opal-frontend-common/interceptors/http-error';
import { httpRetryInterceptor } from '@hmcts/opal-frontend-common/interceptors/http-retry';
import { AppInsightsService } from '@hmcts/opal-frontend-common/services/app-insights-service';
import { AuthService } from '@hmcts/opal-frontend-common/services/auth-service';
import { OpalUserService } from '@hmcts/opal-frontend-common/services/opal-user-service';
import { PERMISSIONS } from '@app/constants/permissions.constant';
import { OPAL_USER_STATE_MOCK } from '@hmcts/opal-frontend-common/services/opal-user-service/mocks';
import { GlobalStore } from '@hmcts/opal-frontend-common/stores/global';
import { defer, filter, firstValueFrom, throwError, of, Subject } from 'rxjs';
import { CASES_DRAFT_CHECKER_ROUTING_PATHS } from '../../../cases-draft/routing/constants/cases-draft-checker-routing-paths.constant';
import { CASES_DRAFT_ROUTING_PATHS } from '../../../cases-draft/routing/constants/cases-draft-routing-paths.constant';
import {
  RESPONDENT_ACCOUNT_AT_A_GLANCE_MOCK,
  RESPONDENT_ACCOUNT_HEADER_MOCK,
} from '../../../../services/opal-maintenance-service/mocks/opal-maintenance-respondent-account.mock';
import { casesAccountDetailsRoutes } from '../../routing/cases-account-details.routes';
import { respondentAccountDenialRecoveryRoutes } from './respondent-account-denial-recovery.routes';

@Component({ selector: 'app-test-respondent-permission-denied', template: '<h1>Permission denied</h1>' })
class PermissionDeniedPage {}

@Component({ selector: 'app-test-respondent-approved', template: '<h1>Approved cases</h1>' })
class ApprovedCasesPage {}

describe('Respondent account reads through the common HTTP interceptors', () => {
  const details = '/cases/account/respondent/11748/details';
  const reads = '/opal-maintenance-service/respondent-accounts/11748';
  const headerUrl = reads + '/header-summary';
  const summaryUrl = reads + '/at-a-glance';
  const approvedPaths = [CASES_DRAFT_ROUTING_PATHS, CASES_DRAFT_CHECKER_ROUTING_PATHS].map(
    ({ root, children }) => `${root}/${children.tabs}`,
  );
  const permissionDeniedUrl = '/error/permission-denied';

  function finishEditorLoad(http: HttpTestingController): void {
    http
      .expectOne(reads + '/respondent-account-party')
      .flush(RESPONDENT_EDIT_PARTY_MOCK, { headers: { ETag: '"v1"' } });
    http
      .expectOne((request) => request.url === '/opal-maintenance-service/countries')
      .flush({ count: 1, refData: [{ country_id: 1, country_name: 'Poland', active: true }] });
    TestBed.tick();
  }

  async function startDetails(
    loadError = async () => PermissionDeniedPage,
    from?: string,
    destinationGuard = () => of(true),
    fragment = '',
  ) {
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        provideLocationMocks(),
        provideRouter(
          [
            ...respondentAccountDenialRecoveryRoutes,
            ...casesAccountDetailsRoutes,
            ...approvedPaths.map((path) => ({ path, component: ApprovedCasesPage })),
            { path: 'error/permission-denied', loadComponent: loadError },
            { path: 'destination', component: PermissionDeniedPage, canActivate: [destinationGuard] },
            { path: 'error/internal-server', component: PermissionDeniedPage },
          ],
          withRouterConfig({ canceledNavigationResolution: 'computed' }),
        ),
        provideHttpClient(withInterceptors([httpErrorInterceptor, contentDigestInterceptor, httpRetryInterceptor])),
        provideHttpClientTesting(),
        { provide: AppInsightsService, useValue: { logException: vi.fn() } },
        { provide: AuthService, useValue: { checkAuthenticated: () => of(true) } },
        { provide: OpalUserService, useValue: { getLoggedInUserState: () => of({ status: 'active' }) } },
      ],
    });
    const global = TestBed.inject(GlobalStore);
    const user = structuredClone(OPAL_USER_STATE_MOCK);
    user.business_unit_users[0].permissions = [
      { permission_id: PERMISSIONS['search-and-view-accounts'], permission_name: 'Search and View Accounts' },
    ];
    global.setUserState(user);
    global.setFeatureFlags({ 'release-1c-rm-account-details': true });
    const harness = await RouterTestingHarness.create();
    if (from) await harness.navigateByUrl(from);
    const router = TestBed.inject(Router);
    const resolving = firstValueFrom(router.events.pipe(filter((event) => event instanceof ResolveStart)));
    const navigation = router.navigateByUrl(details + fragment);
    await resolving;
    return { harness, global, router, navigation, http: TestBed.inject(HttpTestingController) };
  }

  async function openDetails({
    loadError,
    from,
    destinationGuard,
    summaryVersion = '"v1"',
  }: {
    loadError?: () => Promise<typeof PermissionDeniedPage>;
    from?: string;
    summaryVersion?: string;
    destinationGuard?: () => import('rxjs').Observable<boolean>;
  } = {}) {
    const setup = await startDetails(loadError, from, destinationGuard);
    setup.http.expectOne(headerUrl).flush(RESPONDENT_ACCOUNT_HEADER_MOCK, { headers: { ETag: '"v1"' } });
    setup.http.expectOne(summaryUrl).flush(RESPONDENT_ACCOUNT_AT_A_GLANCE_MOCK, {
      headers: { ETag: summaryVersion },
    });
    expect(await setup.navigation).toBe(true);
    setup.harness.detectChanges();
    return setup;
  }

  async function expectApprovedRecovery(
    { harness, http, router }: Awaited<ReturnType<typeof startDetails>>,
    approvedUrl: string,
  ) {
    harness.detectChanges();
    expect(router.url).toBe(permissionDeniedUrl);
    expect(harness.routeNativeElement?.querySelector('h1')?.textContent).toBe('You do not have permission for this');
    const goBack = harness.routeNativeElement?.querySelector<HTMLAnchorElement>('#respondent-account-denied-go-back');
    expect(goBack?.getAttribute('href')).toBe(approvedUrl);

    const returned = firstValueFrom(router.events.pipe(filter((event) => event instanceof NavigationEnd)));
    goBack?.click();
    await returned;

    expect(router.url).toBe(approvedUrl);
    http.expectNone((request) => request.url.startsWith(reads));
    http.verify();
  }

  it.each([
    { status: 503, statusText: 'Service unavailable', attempts: 2 },
    { status: 409, statusText: 'Conflict', attempts: 1 },
    { status: 204, statusText: 'No content', attempts: 1 },
  ])('keeps Approved and the shared banner when Header returns $status', async ({ status, statusText, attempts }) => {
    const approvedUrl = `/${approvedPaths[0]}#approved`;
    const { global, harness, http, router, navigation } = await startDetails(undefined, approvedUrl);
    const operationId = status === 204 ? null : 'synthetic-header-error';
    const problem = operationId ? { retriable: true, operation_id: operationId } : null;
    for (let attempt = 0; attempt < attempts; attempt++) {
      http.expectOne(headerUrl).flush(problem, { status, statusText });
    }

    http.expectNone(summaryUrl);
    expect(await navigation).toBe(false);
    harness.detectChanges();
    expect(router.url).toBe(approvedUrl);
    expect(harness.routeNativeElement?.querySelector('h1')?.textContent).toBe('Approved cases');
    expect(global.bannerError()).toEqual({
      error: true,
      title: 'There was a problem',
      message: 'You can try again. If the problem persists, contact the service desk.',
      operationId,
    });
    http.verify();
  });

  it('uses the shared Permission Denied page when Header resolution fails before activation', async () => {
    const approvedUrl = `/${approvedPaths[0]}#approved`;
    const { harness, http, router, navigation } = await startDetails(undefined, approvedUrl);
    const denied = firstValueFrom(router.events.pipe(filter((event) => event instanceof NavigationEnd)));
    http.expectOne(headerUrl).flush({ retriable: false }, { status: 403, statusText: 'Forbidden' });
    expect(await navigation).toBe(false);
    await denied;
    harness.detectChanges();

    expect(router.url).toBe(permissionDeniedUrl);
    expect(harness.routeNativeElement?.querySelector('h1')?.textContent).toBe('Permission denied');
    expect(harness.routeNativeElement?.querySelector('#respondent-account-denied-go-back')).toBeNull();
    http.expectNone(summaryUrl);
    http.verify();
  });

  it.each(approvedPaths)(
    'returns an initial Summary denial to /%s#approved without activating account details',
    async (path) => {
      const approvedUrl = `/${path}#approved`;
      const setup = await startDetails(undefined, approvedUrl);
      const { harness, http, router, navigation } = setup;
      http.expectNone(summaryUrl);
      http.expectOne(headerUrl).flush(RESPONDENT_ACCOUNT_HEADER_MOCK);
      expect(router.url).toBe(approvedUrl);
      expect(harness.routeNativeElement?.querySelector('h1')?.textContent).toBe('Approved cases');

      const denied = firstValueFrom(router.events.pipe(filter((event) => event instanceof NavigationEnd)));
      http.expectOne(summaryUrl).flush({ retriable: false }, { status: 403, statusText: 'Forbidden' });
      expect(await navigation).toBe(false);
      await denied;
      await expectApprovedRecovery(setup, approvedUrl);
    },
  );

  it('uses the shared Permission Denied page for a direct initial Summary denial', async () => {
    const { harness, http, router, navigation } = await startDetails();
    http.expectOne(headerUrl).flush(RESPONDENT_ACCOUNT_HEADER_MOCK);
    const denied = firstValueFrom(router.events.pipe(filter((event) => event instanceof NavigationEnd)));
    http.expectOne(summaryUrl).flush({ retriable: false }, { status: 403, statusText: 'Forbidden' });
    expect(await navigation).toBe(false);
    await denied;
    harness.detectChanges();

    expect(router.url).toBe(permissionDeniedUrl);
    expect(harness.routeNativeElement?.querySelector('h1')?.textContent).toBe('Permission denied');
    expect(harness.routeNativeElement?.querySelector('#respondent-account-denied-go-back')).toBeNull();
    http.verify();
  });

  it('cancels a superseded Approved Summary read without adding Go back to an unrelated denial', async () => {
    const approvedUrl = `/${approvedPaths[0]}#approved`;
    const { harness, http, router, navigation } = await startDetails(undefined, approvedUrl);
    http.expectOne(headerUrl).flush(RESPONDENT_ACCOUNT_HEADER_MOCK);
    const summary = http.expectOne(summaryUrl);
    expect(summary.cancelled).toBe(false);

    expect(await router.navigateByUrl(permissionDeniedUrl)).toBe(true);
    expect(await navigation).toBe(false);
    expect(summary.cancelled).toBe(true);
    harness.detectChanges();

    expect(router.url).toBe(permissionDeniedUrl);
    expect(harness.routeNativeElement?.querySelector('h1')?.textContent).toBe('Permission denied');
    expect(harness.routeNativeElement?.querySelector('#respondent-account-denied-go-back')).toBeNull();
    http.verify();
  });

  it('returns a post-activation Refresh denial to the Approved list without rereading the account', async () => {
    const approvedUrl = `/${approvedPaths[0]}#approved`;
    const setup = await openDetails({ from: approvedUrl, summaryVersion: '"v2"' });
    const { harness, http, router } = setup;
    expect(router.url).toBe(details);
    const page = harness.routeNativeElement!;
    page.querySelector<HTMLAnchorElement>('#respondent-account-refresh')!.click();
    http.expectOne(headerUrl).flush(RESPONDENT_ACCOUNT_HEADER_MOCK);
    const denied = firstValueFrom(router.events.pipe(filter((event) => event instanceof NavigationEnd)));
    http.expectOne(summaryUrl).flush({ retriable: false }, { status: 403, statusText: 'Forbidden' });
    await denied;

    await expectApprovedRecovery(setup, approvedUrl);
  });

  async function openStaleAccount() {
    const { harness, global, http } = await openDetails({ summaryVersion: '"v2"' });
    const page = harness.routeNativeElement!;
    const refresh = page.querySelector<HTMLAnchorElement>('#respondent-account-refresh')!;
    refresh.focus();
    refresh.click();
    TestBed.tick();
    return { global, http, page, refresh };
  }

  it('focuses the confirmation only after both Refresh reads settle and restores heading focus on Dismiss', async () => {
    const { http, page, refresh } = await openStaleAccount();
    refresh.click();
    http.expectNone(summaryUrl);
    http.expectOne(headerUrl).flush(RESPONDENT_ACCOUNT_HEADER_MOCK, { headers: { ETag: '"v3"' } });
    TestBed.tick();
    expect(document.activeElement).toBe(refresh);
    expect(page.querySelector('#respondent-account-freshness-confirmation')).toBeNull();

    http.expectOne(summaryUrl).flush(RESPONDENT_ACCOUNT_AT_A_GLANCE_MOCK, { headers: { ETag: '"v3"' } });
    TestBed.tick();
    const confirmation = page.querySelector<HTMLElement>('#respondent-account-freshness-confirmation')!;
    expect(document.activeElement).toBe(confirmation);
    const dismiss = confirmation.querySelector<HTMLButtonElement>('button')!;
    dismiss.focus();
    dismiss.click();
    TestBed.tick();
    expect(confirmation.isConnected).toBe(false);
    expect(document.activeElement).toBe(page.querySelector('h1'));
    http.verify();
  });

  it('restores Refresh focus after an incomplete pair without taking focus from another control', async () => {
    const { http, page, refresh } = await openStaleAccount();
    refresh.blur();
    http.expectOne(headerUrl).flush(RESPONDENT_ACCOUNT_HEADER_MOCK, { headers: { ETag: '"v3"' } });
    http.expectOne(summaryUrl).flush(RESPONDENT_ACCOUNT_AT_A_GLANCE_MOCK);
    TestBed.tick();
    expect(document.activeElement).toBe(refresh);

    refresh.click();
    TestBed.tick();
    const tab = page.querySelector<HTMLAnchorElement>('#respondent-account-tab-authority')!;
    tab.focus();
    http.expectOne(headerUrl).flush(RESPONDENT_ACCOUNT_HEADER_MOCK, { headers: { ETag: '"v4"' } });
    http.expectOne(summaryUrl).flush(RESPONDENT_ACCOUNT_AT_A_GLANCE_MOCK, { headers: { ETag: '"v4"' } });
    TestBed.tick();
    expect(page.querySelector('#respondent-account-freshness-confirmation')).not.toBeNull();
    expect(document.activeElement).toBe(tab);
    http.verify();
  });

  it('shows a read error above the heading and recovers when the user returns to At a glance', async () => {
    const { harness, http, router, navigation } = await startDetails();
    http.expectOne(headerUrl).flush(RESPONDENT_ACCOUNT_HEADER_MOCK);
    http.expectOne(summaryUrl).flush(null, { status: 204, statusText: 'No content' });
    expect(await navigation).toBe(true);
    harness.detectChanges();
    const page = harness.routeNativeElement!;

    const alert = page.querySelector('#respondent-account-read-error-summary')!;
    expect(page.querySelector('#respondent-account-number')?.textContent).toContain(
      RESPONDENT_ACCOUNT_HEADER_MOCK.accountNumber,
    );
    expect(alert.textContent).toContain('There was a problem');
    expect(alert.querySelector('button, a')).toBeNull();
    expect(alert.compareDocumentPosition(page.querySelector('h1')!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    http.expectNone((request) => request.url.startsWith(reads));

    await router.navigateByUrl(details + '#authority');
    http.expectOne(reads + '/authority').flush(authorityMocks.populated);
    await router.navigateByUrl(details);
    TestBed.tick();
    http.expectOne(summaryUrl).flush(RESPONDENT_ACCOUNT_AT_A_GLANCE_MOCK);
    TestBed.tick();
    expect(page.querySelector('#respondent-account-read-error-summary')).toBeNull();
    expect(page.querySelector('#respondent-account-panel-at-a-glance')?.textContent).toContain(
      RESPONDENT_ACCOUNT_AT_A_GLANCE_MOCK.comment,
    );
    http.expectNone(headerUrl);
    http.verify();
  });

  it.each(['allowed', 'elsewhere', 'view-only', 'no-view', 'terminal'] as const)(
    'checks the Change destination with %s access or header data',
    async (scenario) => {
      const { global, http } = await openDetails();
      const user = structuredClone(global.userState());
      const role = user.business_unit_users[0];
      if (scenario === 'no-view') role.permissions = [];
      if (scenario === 'allowed' || scenario === 'elsewhere') {
        role.business_unit_id = RESPONDENT_ACCOUNT_HEADER_MOCK.businessUnitId + (scenario === 'elsewhere' ? 1 : 0);
        role.permissions.push({
          permission_id: PERMISSIONS['account-maintenance'],
          permission_name: 'Account Maintenance',
        });
      }
      global.setUserState(user);
      const router = TestBed.inject(Router);
      const path = details.replace('/details', '/respondent/change');
      const url = path + '#contact-details';
      const settled = firstValueFrom(router.events.pipe(filter((event) => event instanceof NavigationEnd)));
      const navigation = router.navigateByUrl(url);
      if (scenario !== 'no-view') {
        const read = await vi.waitFor(() => http.expectOne(headerUrl));
        if (scenario === 'terminal') read.flush({ retriable: false }, { status: 403, statusText: 'Forbidden' });
        else read.flush(RESPONDENT_ACCOUNT_HEADER_MOCK);
      }
      await navigation;
      await settled;
      const destinations = {
        allowed: url,
        elsewhere: path + '/permission-denied',
        'no-view': '/error/permission-denied',
        'view-only': '/error/permission-denied',
        terminal: '/error/permission-denied',
      };
      expect(router.url).toBe(destinations[scenario]);
      if (scenario === 'allowed') finishEditorLoad(http);
      http.verify();
    },
  );

  it.each([
    { status: 503, statusText: 'Service unavailable', attempts: 2 },
    { status: 409, statusText: 'Conflict', attempts: 1 },
    { status: 204, statusText: 'No content', attempts: 1 },
    { status: 200, statusText: 'OK', attempts: 1 },
  ])(
    'keeps the Respondent tab and failure details when Change Header returns $status',
    async ({ status, statusText, attempts }) => {
      const { harness, global, http, router } = await openDetails();
      const user = structuredClone(global.userState());
      user.business_unit_users[0].business_unit_id = RESPONDENT_ACCOUNT_HEADER_MOCK.businessUnitId;
      user.business_unit_users[0].permissions.push({
        permission_id: PERMISSIONS['account-maintenance'],
        permission_name: 'Account Maintenance',
      });
      global.setUserState(user);
      const tabUrl = details + '#respondent';
      await harness.navigateByUrl(tabUrl);
      http.expectOne(reads + '/respondent-account-party').flush(RESPONDENT_ACCOUNT_PARTY_MOCK);
      TestBed.tick();
      const detailsPage = () => harness.routeNativeElement?.querySelector('app-cases-account-respondent-details');
      const page = detailsPage();
      const changeUrl = details.replace('/details', '/respondent/change') + '#contact-details';
      const failedNavigation = router.navigateByUrl(changeUrl);
      const operationId = status >= 400 ? 'synthetic-change-header' : null;
      const problem = operationId ? { retriable: true, operation_id: operationId } : null;
      const firstRead = await vi.waitFor(() => http.expectOne(headerUrl));
      firstRead.flush(problem, { status, statusText });
      for (let attempt = 1; attempt < attempts; attempt++) {
        http.expectOne(headerUrl).flush(problem, { status, statusText });
      }
      expect(await failedNavigation).toBe(false);
      harness.detectChanges();
      expect(router.url).toBe(tabUrl);
      expect(detailsPage()).toBe(page);
      expect(page?.querySelector('app-cases-account-respondent-details-respondent-tab')?.textContent).toContain(
        'Synthetic information',
      );
      expect(global.bannerError()).toEqual({
        error: true,
        title: 'There was a problem',
        message: 'You can try again. If the problem persists, contact the service desk.',
        operationId,
      });
      http.expectNone((request) => request.url.startsWith(reads));

      const recovery = router.navigateByUrl(changeUrl);
      (await vi.waitFor(() => http.expectOne(headerUrl))).flush(RESPONDENT_ACCOUNT_HEADER_MOCK);
      expect(await recovery).toBe(true);
      expect(router.url).toBe(changeUrl);
      harness.detectChanges();
      finishEditorLoad(http);
      harness.detectChanges();
      expect(global.bannerError().error).toBeNull();
      expect(harness.routeNativeElement?.querySelector('h1')?.textContent?.trim()).toBe('Respondent details');
      http.verify();
    },
  );

  it.each([false, undefined])(
    'hides Change actions when the release flag becomes %s on an open tab',
    async (enabled) => {
      const { harness, http, global } = await openDetails();
      const user = structuredClone(global.userState());
      user.business_unit_users[0].business_unit_id = RESPONDENT_ACCOUNT_HEADER_MOCK.businessUnitId;
      user.business_unit_users[0].permissions.push({
        permission_id: PERMISSIONS['account-maintenance'],
        permission_name: 'Account Maintenance',
      });
      user.business_unit_users[0].permissions.push({ permission_id: 32, permission_name: 'Notes' });
      global.setUserState(user);
      await harness.navigateByUrl(details + '#respondent');
      http.expectOne(reads + '/respondent-account-party').flush(RESPONDENT_ACCOUNT_PARTY_MOCK);
      TestBed.tick();
      const changes = () =>
        harness.routeNativeElement!.querySelectorAll('app-cases-account-respondent-details-respondent-tab a');
      expect(changes()).toHaveLength(5);

      expect(harness.routeNativeElement!.querySelector('#respondent-account-add-note')).not.toBeNull();
      global.setFeatureFlags(enabled === undefined ? {} : { 'release-1c-rm-account-details': enabled });
      TestBed.tick();
      expect(changes()).toHaveLength(0);
      expect(harness.routeNativeElement!.querySelector('#respondent-account-add-note')).toBeNull();

      global.setFeatureFlags({ 'release-1c-rm-account-details': true });
      TestBed.tick();
      expect(changes()).toHaveLength(5);
      http.verify();
    },
  );

  it('denies the Respondent fragment without Search and View Accounts before any party read', async () => {
    const { global, router, http } = await openDetails();
    const user = structuredClone(global.userState());
    user.business_unit_users[0].permissions = [];
    global.setUserState(user);
    await router.navigateByUrl(details + '#respondent');
    expect(router.url).toBe(permissionDeniedUrl);
    http.verify();
  });

  it('recovers party failures through tab re-entry and Header failures through inline Refresh', async () => {
    const { harness, http } = await openDetails({ summaryVersion: '"v2"' });
    await harness.navigateByUrl(details + '#respondent');
    const partyUrl = reads + '/respondent-account-party';
    const page = harness.routeNativeElement!;
    http.expectOne(partyUrl).flush({});
    TestBed.tick();
    expect(page.querySelector('#respondent-account-read-error-party')?.textContent).toContain('There was a problem');
    expect(page.querySelector('button')).toBeNull();
    await harness.navigateByUrl(details + '#authority');
    http.expectOne(reads + '/authority').flush(authorityMocks.populated);
    await harness.navigateByUrl(details + '#respondent');
    http.expectOne(partyUrl).flush(RESPONDENT_ACCOUNT_PARTY_MOCK);
    TestBed.tick();
    expect(page.textContent).toContain('Synthetic information');
    page.querySelector<HTMLElement>('#respondent-account-refresh')!.click();
    http.expectOne(headerUrl).flush({});
    TestBed.tick();
    expect(page.querySelector('#respondent-account-read-error-header')).not.toBeNull();
    page.querySelector<HTMLElement>('#respondent-account-refresh')!.click();
    http.expectOne(headerUrl).flush(RESPONDENT_ACCOUNT_HEADER_MOCK);
    http.expectOne(partyUrl).flush(RESPONDENT_ACCOUNT_PARTY_MOCK);
    TestBed.tick();
    expect(page.querySelector('#respondent-account-read-error-header')).toBeNull();
    expect(page.textContent).toContain('Synthetic information');
    http.verify();
  });

  it.each(['leave', 'reject-reentry', 'reject-refresh'] as const)(
    'cancels the pending party read before the destination guard settles: %s',
    async (scenario) => {
      const decision = new Subject<boolean>();
      let guardEntered!: () => void;
      const entered = new Promise<void>((resolve) => {
        guardEntered = resolve;
      });
      const { harness, http } = await openDetails({
        summaryVersion: '"v2"',
        destinationGuard: () => {
          guardEntered();
          return decision.asObservable();
        },
      });
      const router = TestBed.inject(Router);
      await harness.navigateByUrl(details + '#respondent');
      const partyUrl = reads + '/respondent-account-party';
      if (scenario === 'reject-reentry') {
        http.expectOne(partyUrl).flush({});
        TestBed.tick();
        await harness.navigateByUrl(details + '#authority');
        http.expectOne(reads + '/authority').flush(authorityMocks.populated);
        await harness.navigateByUrl(details + '#respondent');
      } else if (scenario === 'reject-refresh') {
        http.expectOne(partyUrl).flush(RESPONDENT_ACCOUNT_PARTY_MOCK, { headers: { ETag: '"v2"' } });
        TestBed.tick();
        harness.routeNativeElement!.querySelector<HTMLButtonElement>('#respondent-account-refresh')!.click();
        http.expectOne(headerUrl).flush(RESPONDENT_ACCOUNT_HEADER_MOCK, { headers: { ETag: '"v3"' } });
      }
      const authorityTab = '#respondent-account-tab-authority';
      harness.routeNativeElement!.querySelector<HTMLElement>(authorityTab)!.focus();
      const oldParty = http.expectOne(partyUrl);
      const navigation = router.navigateByUrl('/destination');
      await entered;
      TestBed.tick();
      expect(oldParty.cancelled).toBe(true);
      decision.next(scenario === 'leave');
      expect(await navigation).toBe(scenario === 'leave');
      if (scenario === 'leave') {
        expect(router.url).toBe('/destination');
      } else {
        expect(router.url).toBe(details + '#respondent');
        TestBed.tick();
        expect(document.activeElement).toBe(harness.routeNativeElement!.querySelector(authorityTab));
        if (scenario === 'reject-refresh')
          http.expectOne(headerUrl).flush(RESPONDENT_ACCOUNT_HEADER_MOCK, { headers: { ETag: '"v3"' } });
        http.expectOne(partyUrl).flush(RESPONDENT_ACCOUNT_PARTY_MOCK, { headers: { ETag: '"v3"' } });
        TestBed.tick();
        expect(harness.routeNativeElement!.textContent).toContain('Synthetic information');
        if (scenario === 'reject-refresh')
          expect(harness.routeNativeElement!.textContent).toContain('Information is up to date');
      }
      http.verify();
    },
  );

  it('lets the shared permission-denied redirect finish when a tab is clicked as the read fails', async () => {
    let finishErrorLoad!: (page: typeof PermissionDeniedPage) => void;
    const errorPage = new Promise<typeof PermissionDeniedPage>((resolve) => {
      finishErrorLoad = resolve;
    });
    const { harness, http } = await openDetails({ loadError: () => errorPage, summaryVersion: '"v2"' });
    const router = TestBed.inject(Router);
    const page = harness.routeNativeElement!;

    page.querySelector<HTMLAnchorElement>('#respondent-account-refresh')!.click();
    const respondentTab = page.querySelector<HTMLAnchorElement>('#respondent-account-tab-respondent')!;
    http.expectOne(headerUrl).flush(RESPONDENT_ACCOUNT_HEADER_MOCK, { headers: { ETag: '"v3"' } });
    const navigation = firstValueFrom(router.events.pipe(filter((event) => event instanceof NavigationEnd)));
    http.expectOne(summaryUrl).flush({ retriable: false }, { status: 403, statusText: 'Forbidden' });
    // Click the existing link before Angular renders the terminal read state.
    expect(respondentTab.isConnected).toBe(true);
    respondentTab.click();
    harness.detectChanges();
    const textWhileRedirecting = page.textContent;
    finishErrorLoad(PermissionDeniedPage);
    await navigation;
    harness.detectChanges();

    expect(router.url).toBe(permissionDeniedUrl);
    expect(harness.routeNativeElement?.querySelector('h1')?.textContent).toBe('Permission denied');
    expect(harness.routeNativeElement?.querySelector('#respondent-account-denied-go-back')).toBeNull();
    expect(textWhileRedirecting).not.toContain('Loading account details');
    expect(textWhileRedirecting).not.toContain(RESPONDENT_ACCOUNT_HEADER_MOCK.accountNumber);
    expect(textWhileRedirecting).not.toContain('Account details are unavailable');
    http.expectNone((request) => request.url.startsWith(reads));
    http.verify();
  });

  it.each([
    { status: 503, statusText: 'Service unavailable', attempts: 2 },
    { status: 409, statusText: 'Conflict', attempts: 1 },
  ])(
    'shows the $status error code and lets the user repeat the original Refresh action',
    async ({ status, statusText, attempts }) => {
      const { page, global, http, refresh } = await openStaleAccount();
      http.expectOne(headerUrl).flush(RESPONDENT_ACCOUNT_HEADER_MOCK);
      const problem = {
        retriable: true,
        title: 'Summary unavailable',
        detail: 'Try again or contact the service desk.',
        operation_id: 'reference-11748',
      };
      for (let attempt = 0; attempt < attempts; attempt++) {
        http.expectOne(summaryUrl).flush(problem, { status, statusText });
      }
      expect(global.bannerError().error).toBeNull();
      TestBed.tick();

      const alert = page.querySelector('#respondent-account-read-error-summary');
      expect(alert?.textContent).toContain(problem.title);
      expect(alert?.textContent).toContain(problem.detail);
      expect(alert?.textContent).toContain(`Error code: ${problem.operation_id}`);
      expect(alert?.querySelector('button, a')).toBeNull();
      refresh.click();
      http.expectOne(headerUrl).flush(RESPONDENT_ACCOUNT_HEADER_MOCK, { headers: { ETag: '"v3"' } });
      http.expectOne(summaryUrl).flush(RESPONDENT_ACCOUNT_AT_A_GLANCE_MOCK, { headers: { ETag: '"v3"' } });
      TestBed.tick();
      expect(page.querySelector('#respondent-account-read-error-summary')).toBeNull();
      expect(page.querySelector('#respondent-account-freshness-confirmation')).not.toBeNull();
      http.verify();
    },
  );
  it('removes the Respondent Refresh confirmation before an Authority 204 and recovers on re-entry', async () => {
    const { harness, http, navigation } = await startDetails(undefined, undefined, undefined, '#respondent');
    const partyUrl = reads + '/respondent-account-party';
    const current = { headers: { ETag: '"v3"' } };
    http.expectOne(headerUrl).flush(RESPONDENT_ACCOUNT_HEADER_MOCK, { headers: { ETag: '"v1"' } });
    expect(await navigation).toBe(true);
    harness.detectChanges();
    http.expectOne(partyUrl).flush(RESPONDENT_EDIT_PARTY_MOCK, { headers: { ETag: '"v2"' } });
    harness.detectChanges();
    const page = harness.routeNativeElement!;
    const confirmation = () => page.querySelector('#respondent-account-freshness-confirmation');
    const failure = '#respondent-account-read-error-authority';
    page.querySelector<HTMLElement>('#respondent-account-refresh')!.click();
    http.expectNone(partyUrl);
    http.expectOne(headerUrl).flush({ ...RESPONDENT_ACCOUNT_HEADER_MOCK, accountNumber: 'RM9911748' }, current);
    http.expectOne(partyUrl).flush({ ...RESPONDENT_EDIT_PARTY_MOCK, age: 44 }, current);
    harness.detectChanges();
    expect(page.querySelector('#respondent-account-number')?.textContent).toContain('RM9911748');
    expect(page.querySelector('#respondent-account-panel-respondent')?.textContent).toContain('Age 44');
    expect(confirmation()?.textContent).toContain('Information is up to date');

    await harness.navigateByUrl(details + '#authority');
    const pending = http.expectOne(reads + '/authority');
    expect(confirmation()).toBeNull();
    expect(page.querySelector('#respondent-account-read-status')?.textContent).toContain('Loading account details');
    http.expectNone(summaryUrl);
    http.expectNone(partyUrl);
    pending.flush(null, { status: 204, statusText: 'No Content' });
    harness.detectChanges();
    expect(page.querySelectorAll(failure)).toHaveLength(1);
    expect(page.querySelector(failure)?.textContent).toContain('There was a problem');
    expect(page.querySelector(failure)?.querySelector('button,a')).toBeNull();
    expect(confirmation()).toBeNull();

    await harness.navigateByUrl(details + '#respondent');
    http.expectOne(partyUrl).flush(RESPONDENT_EDIT_PARTY_MOCK, current);
    await harness.navigateByUrl(details + '#authority');
    http.expectOne(reads + '/authority').flush(authorityMocks.populated, current);
    harness.detectChanges();
    expect(page.textContent).toContain('Synthetic Central Authority');
    expect(page.querySelector(failure)).toBeNull();
    expect(confirmation()).toBeNull();
    http.verify();
  });

  it('opens Authority after Header with only the active read and recoverable loading feedback', async () => {
    const { harness, http, navigation } = await startDetails(undefined, undefined, () => of(true), '#authority');
    http.expectNone(reads + '/authority');
    http.expectNone(summaryUrl);
    http.expectOne(headerUrl).flush(RESPONDENT_ACCOUNT_HEADER_MOCK, { headers: { ETag: '"v1"' } });
    expect(await navigation).toBe(true);
    harness.detectChanges();
    expect(harness.routeNativeElement?.querySelector('#respondent-account-read-status')?.textContent).toContain(
      'Loading account details',
    );
    const pending = http.expectOne(reads + '/authority');
    expect(pending.request.params.keys()).toEqual([]);
    pending.flush(authorityMocks.populated, { headers: { ETag: '"v1"' } });
    harness.detectChanges();
    expect(harness.routeNativeElement?.textContent).toContain('Synthetic Central Authority');
    http.expectNone(summaryUrl);
    http.expectNone(reads + '/respondent-account-party');
    http.verify();
  });

  it.each(['initial', 'reentry', 'refresh'] as const)(
    'resumes the %s Authority read after a rejected navigation and preserves focus',
    async (phase) => {
      const decision = new Subject<boolean>();
      let entered!: () => void;
      const guardEntered = new Promise<void>((resolve) => {
        entered = resolve;
      });
      const { harness, http, router } = await openDetails({
        summaryVersion: '"v2"',
        destinationGuard: () => {
          entered();
          return decision.asObservable();
        },
      });
      await harness.navigateByUrl(details + '#authority');
      if (phase !== 'initial') {
        http.expectOne(reads + '/authority').flush(authorityMocks.populated, { headers: { ETag: '"v2"' } });
        if (phase === 'refresh') {
          harness.detectChanges();
          harness.routeNativeElement!.querySelector<HTMLElement>('#respondent-account-refresh')!.click();
          http.expectOne(headerUrl).flush(RESPONDENT_ACCOUNT_HEADER_MOCK, { headers: { ETag: '"v3"' } });
        } else {
          await harness.navigateByUrl(details);
          http.expectOne(summaryUrl).flush(RESPONDENT_ACCOUNT_AT_A_GLANCE_MOCK);
          await harness.navigateByUrl(details + '#authority');
        }
      }
      const oldRead = http.expectOne(reads + '/authority');
      const focused = harness.routeNativeElement!.querySelector<HTMLElement>('#respondent-account-tab-authority')!;
      focused.focus();
      const navigation = router.navigateByUrl('/destination');
      await guardEntered;
      expect(oldRead.cancelled).toBe(true);
      decision.next(false);
      expect(await navigation).toBe(false);
      if (phase === 'refresh')
        http.expectOne(headerUrl).flush(RESPONDENT_ACCOUNT_HEADER_MOCK, { headers: { ETag: '"v3"' } });
      http.expectOne(reads + '/authority').flush(authorityMocks.partial, { headers: { ETag: '"v3"' } });
      harness.detectChanges();
      expect(router.url).toBe(details + '#authority');
      expect(harness.routeNativeElement?.textContent).toContain('Synthetic Central Authority');
      expect(document.activeElement).toBe(focused);
      if (phase === 'refresh') expect(harness.routeNativeElement?.textContent).toContain('Information is up to date');
      http.verify();
    },
  );

  it('settles a terminal Authority read without reviving cancelled work', async () => {
    const { harness, http, router } = await openDetails();
    await harness.navigateByUrl(details + '#authority');
    const destination = firstValueFrom(router.events.pipe(filter((event) => event instanceof NavigationEnd)));
    http.expectOne(reads + '/authority').flush({ retriable: false }, { status: 403, statusText: 'Forbidden' });
    await destination;
    harness.detectChanges();
    expect(router.url).toBe(permissionDeniedUrl);
    expect(harness.routeNativeElement?.textContent).toContain('Permission denied');
    http.verify();
  });
  it('resumes Authority after a destination guard errors and keeps a skipped navigation harmless', async () => {
    const { harness, http, router } = await openDetails({
      destinationGuard: () => throwError(() => new Error('Synthetic rejected navigation')),
    });
    await harness.navigateByUrl(details + '#authority');
    const interrupted = http.expectOne(reads + '/authority');
    await expect(router.navigateByUrl('/destination')).rejects.toThrow('Synthetic rejected navigation');
    expect(interrupted.cancelled).toBe(true);
    const resumed = http.expectOne(reads + '/authority');
    expect(await router.navigateByUrl(details + '#authority')).toBe(false);
    expect(resumed.cancelled).toBe(false);
    resumed.flush(authorityMocks.populated);
    harness.detectChanges();
    expect(harness.routeNativeElement?.textContent).toContain('Synthetic Central Authority');
    http.verify();
  });
  it.each(['initial', 'refresh'] as const)(
    'keeps the Change guard Header independent and restores a useful %s Authority error after setup fails',
    async (phase) => {
      const { harness, http, router, global } = await openDetails({ summaryVersion: '"v2"' });
      const user = structuredClone(OPAL_USER_STATE_MOCK);
      user.business_unit_users[0].business_unit_id = RESPONDENT_ACCOUNT_HEADER_MOCK.businessUnitId;
      user.business_unit_users[0].permissions = [
        { permission_id: PERMISSIONS['search-and-view-accounts'], permission_name: 'Search and View Accounts' },
        { permission_id: PERMISSIONS['account-maintenance'], permission_name: 'Account Maintenance' },
      ];
      global.setUserState(user);
      await harness.navigateByUrl(details + '#authority');
      if (phase === 'refresh') {
        http.expectOne(reads + '/authority').flush(authorityMocks.populated, { headers: { ETag: '"v2"' } });
        harness.detectChanges();
        harness.routeNativeElement!.querySelector<HTMLElement>('#respondent-account-refresh')!.click();
        http.expectOne(headerUrl).flush(RESPONDENT_ACCOUNT_HEADER_MOCK, { headers: { ETag: '"v3"' } });
      }
      const oldRead = http.expectOne(reads + '/authority');
      const maintenance = TestBed.inject(OpalMaintenanceService);
      const readHeader = maintenance.getRespondentAccountHeaderSummary.bind(maintenance);
      const readsStarted = new Subject<void>();
      vi.spyOn(maintenance, 'getRespondentAccountHeaderSummary').mockImplementation((id) =>
        defer(() => {
          readsStarted.next();
          return readHeader(id);
        }),
      );
      const guardStarted = firstValueFrom(readsStarted);
      const navigation = router.navigateByUrl('/cases/account/respondent/11748/authority/change');
      await guardStarted;
      expect(oldRead.cancelled).toBe(true);
      const problem = {
        status: 503,
        retriable: true,
        title: 'Change unavailable',
        detail: 'Try the action again.',
        operation_id: 'AUTHORITY-CHANGE-SETUP',
      };
      http.expectOne(headerUrl).flush(problem, { status: 503, statusText: 'Unavailable' });
      http.expectOne(headerUrl).flush(problem, { status: 503, statusText: 'Unavailable' });
      expect(await navigation).toBe(false);
      expect(router.url).toBe(details + '#authority');
      harness.detectChanges();
      expect(
        harness.routeNativeElement?.querySelector('#respondent-account-read-error-authority')?.textContent,
      ).toContain(problem.operation_id);
      expect(harness.routeNativeElement?.querySelector('#respondent-account-read-status')?.textContent?.trim()).toBe(
        '',
      );
      expect(global.bannerError().error).toBeFalsy();
      http.expectNone(reads + '/authority');
      if (phase === 'refresh') expect(harness.routeNativeElement?.textContent).toContain('Synthetic Central Authority');
      const nextGuard = firstValueFrom(readsStarted);
      const recovered = router.navigateByUrl('/cases/account/respondent/11748/authority/change');
      await nextGuard;
      const repeatedProblem = { ...problem, operation_id: 'AUTHORITY-CHANGE-AGAIN' };
      http.expectOne(headerUrl).flush(repeatedProblem, { status: 503, statusText: 'Unavailable' });
      http.expectOne(headerUrl).flush(repeatedProblem, { status: 503, statusText: 'Unavailable' });
      expect(await recovered).toBe(false);
      harness.detectChanges();
      const banner = harness.routeNativeElement?.querySelector('#respondent-account-read-error-authority');
      expect(banner?.textContent).toContain(repeatedProblem.operation_id);
      expect(banner?.textContent).not.toContain(problem.operation_id);
      expect(global.bannerError().error).toBeFalsy();
      const finalRead = firstValueFrom(readsStarted);
      const finalAttempt = router.navigateByUrl('/cases/account/respondent/11748/authority/change');
      await finalRead;
      http.expectOne(headerUrl).flush(RESPONDENT_ACCOUNT_HEADER_MOCK);
      expect(await finalAttempt).toBe(true);
      harness.detectChanges();
      http.expectOne(reads + '/authority').flush(authorityMocks.populated, { headers: { ETag: '"v2"' } });
      http.expectOne((req) => req.url.endsWith('/major-creditors')).flush({ count: 0, refData: [] });
      harness.detectChanges();
      expect(harness.routeNativeElement?.querySelector('#returnToCaseDetails')).toBeTruthy();
      http.verify();
    },
  );

  async function openAuthorityEditor() {
    const setup = await openDetails();
    const { global, http, router, harness } = setup;
    const user = structuredClone(global.userState());
    const role = user.business_unit_users[0];
    role.business_unit_id = RESPONDENT_ACCOUNT_HEADER_MOCK.businessUnitId;
    role.permissions.push({
      permission_id: PERMISSIONS['account-maintenance'],
      permission_name: 'Account Maintenance',
    });
    global.setUserState(user);
    const navigation = router.navigateByUrl(details.replace('/details', '/authority/change'));
    const header = await vi.waitFor(() => http.expectOne(headerUrl));
    http.expectNone(reads + '/authority');
    header.flush(RESPONDENT_ACCOUNT_HEADER_MOCK, { headers: { ETag: '"11"' } });
    expect(await navigation).toBe(true);
    harness.detectChanges();
    const list = http.expectOne((req) => req.url.endsWith('/major-creditors'));
    const authority = http.expectOne(reads + '/authority');
    return { ...setup, list, authority };
  }

  it('warns only after an edit in the active Authority form', async () => {
    const { http, harness, list, authority } = await openAuthorityEditor();
    const unload = () => window.dispatchEvent(new Event('beforeunload', { cancelable: true }));
    expect(unload()).toBe(true);
    list.flush({ count: 0, refData: [] });
    authority.flush(authorityMocks.retainedReferences, { headers: { ETag: '"12"' } });
    harness.detectChanges();
    expect(unload()).toBe(true);
    const field = harness.routeNativeElement!.querySelector<HTMLInputElement>(
      '#create_casefile_central_authority_remo_reference',
    )!;
    field.value = 'Updated';
    field.dispatchEvent(new Event('input', { bubbles: true }));
    harness.detectChanges();
    expect(unload()).toBe(false);
    http.verify();
  });

  it('waits for the list, sends one reference-only write, then confirms only the fresh Authority return', async () => {
    const { http, harness, router, list, authority } = await openAuthorityEditor();
    authority.flush(authorityMocks.retainedReferences, { headers: { ETag: '"12"' } });
    harness.detectChanges();
    expect(harness.routeNativeElement?.querySelector('form')).toBeNull();
    list.flush({ count: 0, refData: [] });
    harness.detectChanges();
    const form = harness.routeNativeElement!.querySelector('form')!;
    form.dispatchEvent(new SubmitEvent('submit'));
    form.dispatchEvent(new SubmitEvent('submit'));
    harness.detectChanges();
    expect(form.hasAttribute('inert')).toBe(true);
    const save = await vi.waitFor(() => http.expectOne({ method: 'PATCH', url: reads }));
    expect(save.request.headers.get('If-Match')).toBe('"12"');
    expect(JSON.parse(save.request.body)).toEqual({
      authority: { central_authority_id: null, remo_reference: 'SYN-RETAINED-001', ca_reference: 'SYN-RETAINED-002' },
    });
    const returned = firstValueFrom(router.events.pipe(filter((event) => event instanceof NavigationEnd)));
    save.flush(null, { status: 204, statusText: 'No Content' });
    const header = await vi.waitFor(() => http.expectOne(headerUrl));
    header.flush(RESPONDENT_ACCOUNT_HEADER_MOCK);
    await returned;
    expect(router.url).toBe(details + '#authority');
    http.expectOne(reads + '/authority').flush(authorityMocks.retainedReferences);
    harness.detectChanges();
    expect(harness.routeNativeElement?.textContent).toContain('Central authority details updated.');
    expect(harness.routeNativeElement?.textContent).not.toContain('Respondent details updated.');
    http.verify();
  });

  it('keeps a failed Authority read separate from a valid empty lookup and never offers a write without a version', async () => {
    const { http, harness, list, authority } = await openAuthorityEditor();
    list.flush({ count: 0, refData: [] });
    authority.flush(authorityMocks.none);
    harness.detectChanges();
    expect(harness.routeNativeElement?.querySelector('#authority-change-error')).toBeTruthy();
    expect(harness.routeNativeElement?.querySelector('form')).toBeNull();
    http.verify();
  });
});
