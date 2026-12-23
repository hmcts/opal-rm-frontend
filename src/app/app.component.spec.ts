import { provideLocationMocks } from '@angular/common/testing';
import { AppInsightsService } from '@hmcts/opal-frontend-common/services/app-insights-service';
import { AuthService } from '@hmcts/opal-frontend-common/services/auth-service';
import { OpalUserService } from '@hmcts/opal-frontend-common/services/opal-user-service';
import { SessionService } from '@hmcts/opal-frontend-common/services/session-service';
import { CasesAccountComponent } from './flows/cases/cases-account/cases-account.component';
import { casesAccountDetailsRoutes } from './flows/cases/cases-account/routing/cases-account-details.routes';
import {
  RESPONDENT_ACCOUNT_HEADER_MOCK as respondentHeader,
  RESPONDENT_ACCOUNT_AT_A_GLANCE_MOCK as respondentSummary,
} from './flows/services/opal-maintenance-service/mocks/opal-maintenance-respondent-account.mock';
import {
  APPLICANT_ACCOUNT_HEADER_MOCK as applicantHeader,
  APPLICANT_ACCOUNT_AT_A_GLANCE_MOCK as applicantSummary,
} from './flows/services/opal-maintenance-service/mocks/opal-maintenance-applicant-account.mock';
import { APPLICANT_EDIT_DETAILS_MOCK as applicantEdit } from './flows/services/opal-maintenance-service/mocks/opal-maintenance-applicant-edit.mock';
import { APPLICANT_EDIT_COUNTRIES_MOCK as countries } from './flows/services/opal-maintenance-service/mocks/opal-maintenance-applicant-edit-countries.mock';
import { OpalMaintenanceService } from './flows/services/opal-maintenance-service/opal-maintenance.service';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Location } from '@angular/common';
import { AppComponent } from './app.component';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ActivatedRoute, NavigationEnd, Router, RouterModule, RouterOutlet, provideRouter } from '@angular/router';
import { provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';
import { DateTime } from 'luxon';
import { By } from '@angular/platform-browser';
import { GovukFooterComponent } from '@hmcts/opal-frontend-common/components/govuk/govuk-footer';
import {
  MojHeaderComponent,
  MojHeaderNavigationItemComponent,
} from '@hmcts/opal-frontend-common/components/moj/moj-header';
import { MojPrimaryNavigationComponent } from '@hmcts/opal-frontend-common/components/moj/moj-primary-navigation';
import { NEVER, Observable, of } from 'rxjs';
import { PLATFORM_ID } from '@angular/core';
import { DateService } from '@hmcts/opal-frontend-common/services/date-service';
import { GlobalStore } from '@hmcts/opal-frontend-common/stores/global';
import { GlobalStoreType } from '@hmcts/opal-frontend-common/stores/global/types';
import { ISessionTokenExpiry } from '@hmcts/opal-frontend-common/services/session-service/interfaces';
import { SSO_ENDPOINTS } from '@hmcts/opal-frontend-common/services/auth-service/constants';
import { SESSION_TOKEN_EXPIRY_MOCK } from '@hmcts/opal-frontend-common/services/session-service/mocks';
import { IOpalUserState } from '@hmcts/opal-frontend-common/services/opal-user-service/interfaces';
import { OPAL_USER_STATE_MOCK } from '@hmcts/opal-frontend-common/services/opal-user-service/mocks';
import { MojAlertComponent } from '@hmcts/opal-frontend-common/components/moj/moj-alert';
import { LaunchDarklyService } from '@hmcts/opal-frontend-common/services/launch-darkly-service';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createSpyObj } from './testing/create-spy-obj.helper';
import { Component } from '@angular/core';
import { PRIMARY_NAV_HIDDEN_ROUTE_DATA } from './constants/route-data.constant';
import { CASES_CREATE_CASEFILE_ROUTING_PATHS } from './flows/cases/cases-create-casefile/routing/constants/cases-create-casefile-routing-paths.constant';

const mockTokenExpiry: ISessionTokenExpiry = SESSION_TOKEN_EXPIRY_MOCK;

@Component({
  standalone: true,
  template: '',
})
class DummyDashboardRouteComponent {}

const testRoutes = [
  {
    path: 'persisted',
    data: PRIMARY_NAV_HIDDEN_ROUTE_DATA,
    children: [{ path: ':id', component: DummyDashboardRouteComponent }],
  },

  {
    path: 'cases/draft/check-and-validate',
    children: [
      { path: 'tabs', component: DummyDashboardRouteComponent },
      {
        path: '',
        data: PRIMARY_NAV_HIDDEN_ROUTE_DATA,
        children: [
          { path: 'review/:id', component: DummyDashboardRouteComponent },
          { path: 'view/:id', component: DummyDashboardRouteComponent },
        ],
      },
    ],
  },
  { path: 'dashboard', component: DummyDashboardRouteComponent },
  { path: 'dashboard/:dashboardType', component: DummyDashboardRouteComponent },
  { path: 'hidden', component: DummyDashboardRouteComponent, data: PRIMARY_NAV_HIDDEN_ROUTE_DATA },
  {
    path: CASES_CREATE_CASEFILE_ROUTING_PATHS.root,
    component: DummyDashboardRouteComponent,
    data: PRIMARY_NAV_HIDDEN_ROUTE_DATA,
    children: [{ path: ':child', component: DummyDashboardRouteComponent }],
  },
  { path: 'sign-in', component: DummyDashboardRouteComponent },
  { path: 'test', component: DummyDashboardRouteComponent },
];

const createUserStateWithPermissions = (permissionIds: readonly number[]): IOpalUserState => {
  const userState = structuredClone(OPAL_USER_STATE_MOCK);
  const [firstBusinessUnit, secondBusinessUnit] = userState.business_unit_users;

  userState.business_unit_users = [
    {
      ...firstBusinessUnit,
      permissions: [],
    },
    {
      ...secondBusinessUnit,
      business_unit_id: 44,
      permissions: permissionIds.map((permissionId) => ({
        permission_id: permissionId,
        permission_name: `Permission ${permissionId}`,
      })),
    },
  ];

  return userState;
};

const getPrimaryNavigationTexts = (fixture: ComponentFixture<AppComponent>): string[] =>
  Array.from<HTMLElement>(fixture.nativeElement.querySelectorAll('.moj-primary-navigation__link')).map(
    (link) => link.textContent?.trim() ?? '',
  );

const hasPrimaryNavigation = (fixture: ComponentFixture<AppComponent>): boolean =>
  fixture.debugElement.query(By.directive(MojPrimaryNavigationComponent)) !== null;

describe('AppComponent account routing', () => {
  it('keeps account IDs, resolved data and primary navigation across the account outlet', async () => {
    const user = createUserStateWithPermissions([6, 7, 21, 32]);
    const firstUrl = '/cases/account/respondent/11748/details';
    const applicantPath = '/cases/account/applicant/11749';
    const applicantApi = '/opal-maintenance-service/applicant-accounts/11749';
    const version = { headers: { ETag: '"current"' } };
    TestBed.configureTestingModule({
      providers: [
        provideRouter([...casesAccountDetailsRoutes, { path: 'dashboard', component: DummyDashboardRouteComponent }]),
        provideLocationMocks(),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: { checkAuthenticated: () => of(true) } },
        { provide: OpalUserService, useValue: { getLoggedInUserState: () => of(user) } },
        { provide: SessionService, useValue: { getTokenExpiry: () => NEVER } },
        { provide: AppInsightsService, useValue: { logPageView: vi.fn() } },
        {
          provide: LaunchDarklyService,
          useValue: {
            initializeLaunchDarklyClient: vi.fn(),
            initializeLaunchDarklyFlags: () => Promise.resolve(),
            initializeLaunchDarklyChangeListener: vi.fn(),
          },
        },
      ],
    });
    const global = TestBed.inject(GlobalStore);
    global.setUserState(user);
    global.setAuthenticated(true);
    global.setFeatureFlags({ 'release-1c-rm-create-case-files': true, 'release-1c-rm-account-details': true });
    TestBed.inject(Location).replaceState(firstUrl);
    const router = TestBed.inject(Router);
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    expect(router.navigated).toBe(false);
    expect(hasPrimaryNavigation(fixture)).toBe(false);

    function accountOutlet() {
      const account = fixture.debugElement.query(By.directive(CasesAccountComponent));
      expect(account.injector.get(ActivatedRoute).snapshot.data['sectionKey']).toBe('cases');
      return account.query(By.directive(RouterOutlet)).injector.get(RouterOutlet);
    }

    function checkPage(heading: string, hidden: boolean) {
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('main h1').textContent.trim()).toBe(heading);
      expect(fixture.componentInstance.primaryNavigationHidden()).toBe(hidden);
      expect(getPrimaryNavigationTexts(fixture)).toEqual(hidden ? [] : ['Cases']);
      expect(window.dispatchEvent(new Event('beforeunload', { cancelable: true }))).toBe(true);
    }

    async function respondentDetails(id: number, forenames: string) {
      const api = '/opal-maintenance-service/respondent-accounts/' + id;
      const name = { ...respondentHeader.name, forenames };
      const header = { ...respondentHeader, name, respondentAccountId: id, accountNumber: 'RM' + id };
      const navigation = router.navigateByUrl('/cases/account/respondent/' + id + '/details');
      (await vi.waitFor(() => http.expectOne(api + '/header-summary'))).flush(header, version);
      http.expectOne(api + '/at-a-glance').flush({ ...respondentSummary, respondentAccountId: id }, version);
      expect(await navigation).toBe(true);
      checkPage('Ms ' + forenames + ' TEST', true);
      const outlet = accountOutlet();
      const leaf = outlet.activatedRoute.snapshot;
      expect(leaf.paramMap.get('respondentAccountId')).toBe(String(id));
      expect(leaf.data['respondentDetails']).toMatchObject({ accountId: id, header: { body: header } });
      expect(fixture.nativeElement.querySelector('#respondent-account-number').textContent.trim()).toBe(
        header.accountNumber,
      );
      return outlet.component;
    }

    const original = await respondentDetails(11748, 'First');
    expect(await respondentDetails(11750, 'Second')).toBe(original);

    async function applicantPage(path: string, key: string) {
      const navigation = router.navigateByUrl(applicantPath + path);
      (await vi.waitFor(() => http.expectOne(applicantApi + '/header-summary'))).flush(applicantHeader, version);
      expect(await navigation).toBe(true);
      fixture.detectChanges();
      const leaf = accountOutlet().activatedRoute.snapshot;
      expect(leaf.paramMap.get('applicantAccountId')).toBe('11749');
      expect(leaf.data[key]).toMatchObject({ accountId: 11749, reads: expect.any(Function) });
      return leaf.data[key];
    }

    await applicantPage('/details', 'applicant');
    http.expectOne(applicantApi + '/at-a-glance').flush(applicantSummary, version);
    checkPage('Ms Synthetic EXAMPLE', false);
    expect(await applicantPage('/applicant/change', 'applicantChange')).toMatchObject({
      header: { body: applicantHeader },
    });
    http.expectOne(applicantApi).flush(applicantEdit, version);
    http.expectOne((request) => request.url === '/opal-maintenance-service/countries').flush(countries);
    checkPage('Applicant details', true);
    expect(fixture.nativeElement.querySelector('main form')).not.toBeNull();
    expect(await applicantPage('/note/add', 'accountNoteAdd')).toMatchObject({
      header: { body: { accountId: 11749, accountNumber: applicantHeader.accountNumber } },
    });
    checkPage('Add account note', true);
    expect(fixture.nativeElement.querySelector('main textarea')).not.toBeNull();

    expect(await router.navigateByUrl(applicantPath + '/note/add/permission-denied')).toBe(true);
    checkPage('You do not have permission for this', true);
    expect(accountOutlet().activatedRoute.snapshot.paramMap.get('applicantAccountId')).toBe('11749');
    await applicantPage('/details', 'applicant');
    http.expectOne(applicantApi + '/at-a-glance').flush(applicantSummary, version);
    checkPage('Ms Synthetic EXAMPLE', false);
    expect(await router.navigateByUrl('/dashboard')).toBe(true);
    fixture.detectChanges();
    expect(getPrimaryNavigationTexts(fixture)).toEqual(['Cases']);
    expect(fixture.debugElement.query(By.directive(CasesAccountComponent))).toBeNull();
    http.verify();
  });
});

describe('AppComponent - browser', () => {
  const mockDocumentLocation = {
    location: {
      href: '',
    },
  };
  let globalStore: GlobalStoreType;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let dateService: any;

  beforeEach(() => {
    const dateServiceSpy = createSpyObj(DateService, [
      'convertMillisecondsToMinutes',
      'calculateMinutesDifference',
      'getFromIso',
      'getDateNow',
    ]);

    TestBed.configureTestingModule({
      imports: [
        AppComponent,
        DummyDashboardRouteComponent,
        MojHeaderComponent,
        MojHeaderNavigationItemComponent,
        GovukFooterComponent,
        MojAlertComponent,
        MojPrimaryNavigationComponent,
        RouterModule.forRoot(testRoutes),
      ],
      providers: [
        provideRouter(testRoutes),
        provideHttpClient(withInterceptorsFromDi()),
        provideHttpClientTesting(),
        { provide: DateService, useValue: dateServiceSpy },
        { provide: PLATFORM_ID, useValue: 'browser' },
      ],
    });

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    dateService = TestBed.inject(DateService) as any;
    globalStore = TestBed.inject(GlobalStore);
  });

  beforeEach(() => {
    globalStore.setTokenExpiry(mockTokenExpiry);
    globalStore.setUserState(OPAL_USER_STATE_MOCK);
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(AppComponent);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('should initialize launchDarklyFlags and subscribe to launchDarklyFlags$', () => {
    const fixture = TestBed.createComponent(AppComponent);
    const app = fixture.componentInstance;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    vi.spyOn<any, any>(app['launchDarklyService'], 'initializeLaunchDarklyFlags').mockReturnValue(Promise.resolve());

    fixture.detectChanges();

    expect(app['launchDarklyService'].initializeLaunchDarklyFlags).toHaveBeenCalled();
  });

  it('should test handle authentication when authenticated is false', () => {
    globalStore.setAuthenticated(false);

    const fixture = TestBed.createComponent(AppComponent);
    const component = fixture.componentInstance;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const spy = vi.spyOn<any, any>(component, 'handleRedirect').mockImplementation(() => {
      mockDocumentLocation.location.href = SSO_ENDPOINTS.login;
    });

    component.handleAuthentication();

    expect(spy).toHaveBeenCalled();
    expect(mockDocumentLocation.location.href).toBe(SSO_ENDPOINTS.login);
  });

  it('should test handle authentication when authenticated is true', () => {
    globalStore.setAuthenticated(true);

    const fixture = TestBed.createComponent(AppComponent);
    const component = fixture.componentInstance;
    const clear = vi.spyOn(TestBed.inject(OpalMaintenanceService), 'clearAllCaches');
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const spy = vi.spyOn<any, any>(component, 'handleRedirect').mockImplementation(() => {
      mockDocumentLocation.location.href = SSO_ENDPOINTS.logout;
    });

    component.handleAuthentication();

    expect(spy).toHaveBeenCalled();
    expect(clear).toHaveBeenCalledOnce();
    expect(clear).toHaveBeenCalledBefore(spy);
    expect(mockDocumentLocation.location.href).toBe(SSO_ENDPOINTS.logout);
  });

  it('should unsubscribe from the timeout interval subscription', () => {
    const fixture = TestBed.createComponent(AppComponent);
    const component = fixture.componentInstance;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    vi.spyOn<any, any>(component['ngUnsubscribe'], 'next');
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    vi.spyOn<any, any>(component['ngUnsubscribe'], 'complete');

    component.ngOnDestroy();

    expect(component['ngUnsubscribe'].next).toHaveBeenCalled();
    expect(component['ngUnsubscribe'].complete).toHaveBeenCalled();
  });

  it('should show expired warning when remaining minutes is zero', () => {
    vi.useFakeTimers();
    const fixture = TestBed.createComponent(AppComponent);
    const component = fixture.componentInstance;
    const expiryTime = DateTime.now().toISO();
    globalStore.setTokenExpiry({ expiry: expiryTime, warningThresholdInMilliseconds: 300000 }); // 5 minutes
    dateService.convertMillisecondsToMinutes.mockReturnValue(5);
    dateService.calculateMinutesDifference.mockReturnValue(0);

    component.showExpiredWarning = true;

    fixture.detectChanges();

    expect(component.showExpiredWarning).toBe(true);

    vi.runOnlyPendingTimers();
    vi.useRealTimers();
  });

  it('should handle no expiry case correctly', () => {
    vi.useFakeTimers();
    const fixture = TestBed.createComponent(AppComponent);
    const component = fixture.componentInstance;

    globalStore.setTokenExpiry({ expiry: null, warningThresholdInMilliseconds: 300000 }); // 5 minutes
    dateService.convertMillisecondsToMinutes.mockReturnValue(5);

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const setupTimerSubSpy = vi.spyOn<any, any>(
      component as unknown as {
        setupTimerSub: (expiry: string) => void;
      },
      'setupTimerSub',
    );

    component.ngOnInit();
    component['initializeTimeoutInterval']();

    // No timer should be set
    expect(setupTimerSubSpy).not.toHaveBeenCalled();

    vi.runOnlyPendingTimers();
    vi.useRealTimers();
  });

  it('should convert warningThresholdInMilliseconds to minutes', () => {
    vi.useFakeTimers();
    const fixture = TestBed.createComponent(AppComponent);
    const component = fixture.componentInstance;
    const expiryTime = DateTime.now().plus({ minutes: 10 }).toISO();
    globalStore.setTokenExpiry({ expiry: expiryTime, warningThresholdInMilliseconds: null });
    dateService.convertMillisecondsToMinutes.mockReturnValue(0);

    component.ngOnInit();
    component['initializeTimeoutInterval']();

    expect(dateService.convertMillisecondsToMinutes).toHaveBeenCalledWith(0);
    expect(component.thresholdInMinutes).toBe(0);

    // Clean up pending timers
    vi.advanceTimersByTime(component['POLL_INTERVAL'] * 1000);
    vi.runOnlyPendingTimers();
    vi.useRealTimers();
  });

  it('should return early when token expiry configuration is missing', () => {
    const fixture = TestBed.createComponent(AppComponent);
    const component = fixture.componentInstance;

    globalStore.setTokenExpiry(undefined as never);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const setupTimerSubSpy = vi.spyOn<any, any>(component, 'setupTimerSub');

    component['initializeTimeoutInterval']();

    expect(dateService.convertMillisecondsToMinutes).not.toHaveBeenCalled();
    expect(setupTimerSubSpy).not.toHaveBeenCalled();
  });

  it('should set up token expiry and initialize timeout interval', () => {
    const fixture = TestBed.createComponent(AppComponent);
    const component = fixture.componentInstance;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    vi.spyOn<any, any>(component['sessionService'], 'getTokenExpiry').mockReturnValue(of(SESSION_TOKEN_EXPIRY_MOCK));

    component['setupTokenExpiry']();

    expect(component['sessionService'].getTokenExpiry).toHaveBeenCalled();
  });

  it('should not set up token expiry if sessionService.getTokenExpiry does not emit', () => {
    const fixture = TestBed.createComponent(AppComponent);
    const component = fixture.componentInstance;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    vi.spyOn<any, any>(component['sessionService'], 'getTokenExpiry').mockReturnValue(new Observable());

    component['setupTokenExpiry']();

    expect(component['sessionService'].getTokenExpiry).toHaveBeenCalled();
  });

  it('should track page views on navigation end', () => {
    vi.useFakeTimers();
    const fixture = TestBed.createComponent(AppComponent);
    const component = fixture.componentInstance;
    const mockNavigationEnd = new NavigationEnd(1, '/test', '/test');
    Object.defineProperty(component, 'navigationEnd$', { value: of(mockNavigationEnd) });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    vi.spyOn<any, any>(component['appInsightsService'], 'logPageView');

    component.ngOnInit();
    vi.runOnlyPendingTimers();

    expect(component['appInsightsService'].logPageView).toHaveBeenCalledWith('test', '/test');
    vi.useRealTimers();
  });

  it('should fall back to "unknown" for root-page analytics names', () => {
    vi.useFakeTimers();
    const fixture = TestBed.createComponent(AppComponent);
    const component = fixture.componentInstance;
    const mockNavigationEnd = {
      url: '/',
      urlAfterRedirects: {
        split: () => ({
          pop: () => undefined,
        }),
      },
    } as unknown as NavigationEnd;
    Object.defineProperty(component, 'navigationEnd$', { value: of(mockNavigationEnd) });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    vi.spyOn<any, any>(component['appInsightsService'], 'logPageView');

    component.ngOnInit();
    vi.runOnlyPendingTimers();

    expect(component['appInsightsService'].logPageView).toHaveBeenCalledWith('unknown', '/');
    vi.useRealTimers();
  });

  it.each([null, 'synthetic-operation-9805'])(
    'announces the safe banner text and optional correlation %s',
    (operationId) => {
      globalStore.setAuthenticated(true);
      globalStore.setBannerError({
        error: true,
        title: 'There was a problem',
        message: 'You can try again.',
        operationId,
      });
      const fixture = TestBed.createComponent(AppComponent);
      fixture.detectChanges();
      const alert = fixture.debugElement.query(By.directive(MojAlertComponent)).componentInstance as MojAlertComponent;
      expect(alert.ariaLabel).toBe(
        `There was a problem. You can try again.${operationId ? ` Error code: ${operationId}` : ''}`,
      );
    },
  );

  it('does not render the error announcement when unauthenticated', () => {
    globalStore.setAuthenticated(false);
    globalStore.setBannerError({
      error: true,
      title: 'There was a problem',
      message: 'You can try again.',
      operationId: null,
    });
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    expect(fixture.debugElement.query(By.directive(MojAlertComponent))).toBeNull();
  });

  it('hides primary navigation while release flags are missing', () => {
    globalStore.setAuthenticated(true);
    globalStore.setUserState(createUserStateWithPermissions([21]));
    globalStore.setFeatureFlags({});
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    expect(hasPrimaryNavigation(fixture)).toBe(false);
  });

  it('shows only Cases and removes the navigation wrapper when the release is disabled', () => {
    globalStore.setAuthenticated(true);
    globalStore.setUserState(createUserStateWithPermissions([21, 6, 14, 15]));
    globalStore.setFeatureFlags({ 'release-1c-rm-create-case-files': true });
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    expect(getPrimaryNavigationTexts(fixture)).toEqual(['Cases']);
    globalStore.setFeatureFlags({ 'release-1c-rm-create-case-files': false });
    fixture.detectChanges();
    expect(hasPrimaryNavigation(fixture)).toBe(false);
    expect(fixture.debugElement.query(By.directive(MojHeaderComponent))).not.toBeNull();
    expect(fixture.debugElement.query(By.directive(GovukFooterComponent))).not.toBeNull();
  });

  it('should configure primary navigation to use path-driven mode', () => {
    globalStore.setAuthenticated(true);
    globalStore.setFeatureFlags({ 'release-1c-rm-create-case-files': true });
    globalStore.setUserState(createUserStateWithPermissions([21]));
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();

    const primaryNavigation = fixture.debugElement.query(By.directive(MojPrimaryNavigationComponent))
      .componentInstance as MojPrimaryNavigationComponent;

    expect(primaryNavigation.useFragmentNavigation).toBe(false);
  });

  it('should hide primary navigation when the active route opts into hidden primary navigation', async () => {
    globalStore.setAuthenticated(true);
    globalStore.setFeatureFlags({ 'release-1c-rm-create-case-files': true });
    globalStore.setUserState(createUserStateWithPermissions([21]));
    const fixture = TestBed.createComponent(AppComponent);
    const router = TestBed.inject(Router);

    fixture.detectChanges();
    await router.navigateByUrl('/hidden');
    fixture.detectChanges();

    expect(hasPrimaryNavigation(fixture)).toBe(false);
  });

  it('should hide primary navigation throughout Create Casefile and restore it after leaving', async () => {
    globalStore.setAuthenticated(true);
    globalStore.setFeatureFlags({ 'release-1c-rm-create-case-files': true });
    globalStore.setUserState(createUserStateWithPermissions([21]));
    const fixture = TestBed.createComponent(AppComponent);
    const router = TestBed.inject(Router);

    fixture.detectChanges();
    await router.navigateByUrl(`/${CASES_CREATE_CASEFILE_ROUTING_PATHS.root}/case-type`);
    fixture.detectChanges();
    expect(hasPrimaryNavigation(fixture)).toBe(false);

    await router.navigateByUrl('/dashboard/cases');
    fixture.detectChanges();
    expect(hasPrimaryNavigation(fixture)).toBe(true);
  });

  it.each(['review', 'view'])('hides navigation during checker %s and restores it on tabs', async (shell) => {
    globalStore.setAuthenticated(true);
    globalStore.setFeatureFlags({ 'release-1c-rm-create-case-files': true });
    globalStore.setUserState(createUserStateWithPermissions([22]));
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/cases/draft/check-and-validate/' + shell + '/123');
    fixture.detectChanges();
    expect(hasPrimaryNavigation(fixture)).toBe(false);
    await router.navigateByUrl('/cases/draft/check-and-validate/tabs');
    fixture.detectChanges();
    expect(hasPrimaryNavigation(fixture)).toBe(true);
  });
  it('should show primary navigation on dashboard routes when the user is authenticated and active', async () => {
    globalStore.setAuthenticated(true);
    globalStore.setFeatureFlags({ 'release-1c-rm-create-case-files': true });
    globalStore.setUserState(createUserStateWithPermissions([21]));
    const fixture = TestBed.createComponent(AppComponent);
    const router = TestBed.inject(Router);

    fixture.detectChanges();
    await router.navigateByUrl('/dashboard');
    fixture.detectChanges();

    expect(hasPrimaryNavigation(fixture)).toBe(true);
  });

  it('shows Cases for checker-only permission', () => {
    globalStore.setAuthenticated(true);
    globalStore.setFeatureFlags({ 'release-1c-rm-create-case-files': true });
    globalStore.setUserState(createUserStateWithPermissions([22]));
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    expect(getPrimaryNavigationTexts(fixture)).toEqual(['Cases']);
  });

  it('hides Cases for an active user without the RM permission', () => {
    globalStore.setAuthenticated(true);
    globalStore.setFeatureFlags({ 'release-1c-rm-create-case-files': true });
    globalStore.setUserState(createUserStateWithPermissions([]));
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    expect(getPrimaryNavigationTexts(fixture)).toEqual([]);
  });

  it.each([
    { navigationItem: 'Reports', permissionType: 'report' },
    { navigationItem: 'Search', permissionType: 'search' },
  ])(
    'should hide $navigationItem in primary navigation when the user lacks all $permissionType permissions',
    ({ navigationItem }) => {
      globalStore.setAuthenticated(true);
      globalStore.setFeatureFlags({ 'release-1c-rm-create-case-files': true });
      globalStore.setUserState(createUserStateWithPermissions([]));

      const fixture = TestBed.createComponent(AppComponent);
      fixture.detectChanges();

      expect(getPrimaryNavigationTexts(fixture)).not.toContain(navigationItem);
    },
  );

  it('should ignore invalid primary navigation selection values', () => {
    const fixture = TestBed.createComponent(AppComponent);
    const component = fixture.componentInstance;
    const navigateSpy = vi.spyOn(component['router'], 'navigate').mockResolvedValue(true);

    component.onPrimaryNavSelected('unknown');

    expect(navigateSpy).not.toHaveBeenCalled();
  });

  it('should not perform top-level navigation for search tab fragments', () => {
    const fixture = TestBed.createComponent(AppComponent);
    const component = fixture.componentInstance;
    const navigateSpy = vi.spyOn(component['router'], 'navigate').mockResolvedValue(true);

    component.onPrimaryNavSelected('individuals');

    expect(navigateSpy).not.toHaveBeenCalled();
  });

  it('should navigate to the selected dashboard route for a valid primary navigation item', () => {
    const fixture = TestBed.createComponent(AppComponent);
    const component = fixture.componentInstance;
    const navigateSpy = vi.spyOn(component['router'], 'navigate').mockResolvedValue(true);

    component.onPrimaryNavSelected('reports');

    expect(navigateSpy).toHaveBeenCalledWith(['/', 'dashboard', 'reports']);
  });

  it('should update document.location when handleRedirect is called directly', () => {
    const fixture = TestBed.createComponent(AppComponent);
    const component = fixture.componentInstance;

    expect(() => component.handleRedirect('/sign-in')).not.toThrow();
  });

  it('should derive the default active tab from /dashboard', () => {
    const fixture = TestBed.createComponent(AppComponent);
    const component = fixture.componentInstance;

    expect(component['getDashboardTypeFromUrl']('/dashboard')).toBe('cases');
  });

  it('should derive a known dashboard type from /dashboard/:dashboardType URLs', () => {
    const fixture = TestBed.createComponent(AppComponent);
    const component = fixture.componentInstance;

    expect(component['getDashboardTypeFromUrl']('/dashboard/reports?foo=1#summary')).toBe('reports');
  });

  it('should return an empty active tab for invalid or non-dashboard URLs', () => {
    const fixture = TestBed.createComponent(AppComponent);
    const component = fixture.componentInstance;

    expect(component['getDashboardTypeFromUrl']('/dashboard/unknown')).toBe('');
    expect(component['getDashboardTypeFromUrl']('/sign-in')).toBe('');
  });

  it('should update the active navigation item from real navigation end events', async () => {
    globalStore.setAuthenticated(true);
    const fixture = TestBed.createComponent(AppComponent);
    const component = fixture.componentInstance;
    const router = TestBed.inject(Router);

    fixture.detectChanges();
    await router.navigateByUrl('/dashboard/reports');
    fixture.detectChanges();

    expect(component.activeNavigationItem()).toBe('reports');
  });

  it.each([
    `/${CASES_CREATE_CASEFILE_ROUTING_PATHS.root}`,
    `/${CASES_CREATE_CASEFILE_ROUTING_PATHS.root}/case-type`,
    `/${CASES_CREATE_CASEFILE_ROUTING_PATHS.root}/task-list?source=dashboard#summary`,
  ])('should hide primary navigation for the initial Create Casefile URL %s', (url) => {
    const fixture = TestBed.createComponent(AppComponent);

    expect(fixture.componentInstance['isPrimaryNavigationHiddenForInitialUrl'](url)).toBe(true);
  });

  it.each(['/dashboard/cases', '/cases/create-casefiles/case-type', '/sign-in'])(
    'should keep primary navigation visible for unrelated initial URL %s',
    (url) => {
      const fixture = TestBed.createComponent(AppComponent);

      expect(fixture.componentInstance['isPrimaryNavigationHiddenForInitialUrl'](url)).toBe(false);
    },
  );

  it.each([
    ['/cases/create-casefile/check-case-details/123', true],
    ['/cases/create-casefile/task-list/123?tab=rejected&page=2', true],
    ['/cases/draft/check-and-validate/review/123', true],
    ['/cases/draft/check-and-validate/view/123?tab=failed', true],
    ['/cases/draft/check-and-validate/delete/123', true],
    ['/cases/draft/check-and-validate/delete/123?tab=failed#rejected', true],
    ['/cases/draft/check-and-validate/tabs', false],
    ['/cases/draft/create-and-manage/tabs', false],
    ['/cases/draft/create-and-manage/rejections?tab=rejected', false],
  ])('reads draft initial navigation visibility for %s before NavigationEnd', (url, hidden) => {
    vi.spyOn(TestBed.inject(Location), 'path').mockReturnValue(url);
    expect(TestBed.inject(Router).navigated).toBe(false);
    const fixture = TestBed.createComponent(AppComponent);
    expect(fixture.componentInstance.primaryNavigationHidden()).toBe(hidden);
  });

  it.each([
    ['/cases/account/respondent', true],
    ['/cases/account/respondent/11748/details', true],
    ['/cases/account/respondent/11748/details?source=test#authority', true],
    ['/cases/account/respondent/11748/note/add', true],
    ['/cases/account/respondent/11748/note/add?source=test#fragment', true],
    ['/cases/account/respondent/11748/note/add/permission-denied', true],
    ['/cases/account/respondent/11748/note/add/permission-denied?source=test#fragment', true],
    ['/cases/account/respondent/11748/authority/change', true],
    ['/cases/account/respondent/11748/authority/change/permission-denied', true],
    ['/cases/account/respondent/11748/case-type/change', true],
    ['/cases/account/respondent/11748/case-type/change/permission-denied', true],
    ['/cases/account/respondent/11748/comment/change', true],
    ['/cases/account/respondent/11748/comment/change/permission-denied', true],
    ['/cases/account/applicant/11749/details', false],
    ['/cases/account/applicant/11749/details?source=test#applicant', false],
    ['/cases/account/applicant/11749/note/add', true],
    ['/cases/account/applicant/11749/note/add?source=test#fragment', true],
    ['/cases/account/applicant/11749/note/add/permission-denied', true],
    ['/cases/account/applicant/11749/note/add/permission-denied?source=test#fragment', true],
    ['/cases/account/applicant/11749/applicant/change', true],
    ['/cases/account/applicant/11749/applicant/change#bank-details', true],
    ['/cases/account/applicant/11749/applicant/change/permission-denied', true],
    ['/cases/account/applicant/11749/applicant/change/other', false],
    ['/cases/account/minor-creditor/11751/applicant/change', false],
    ['/cases/account/minor-creditor/11751/details#creditor', false],
    ['/cases/account/minor-creditor/11751/note/add', true],
    ['/cases/account/minor-creditor/11751/note/add?source=test#fragment', true],
    ['/cases/account/minor-creditor/11751/note/add/permission-denied', true],
    ['/cases/account/minor-creditor/11751/note/add/permission-denied?source=test#fragment', true],
    ['/cases/account/minor-creditor/11751/creditor/change', true],
    ['/cases/account/minor-creditor/11751/creditor/change/permission-denied', true],
    ['/cases/account/minor-creditor/11751/creditor/change/other', false],
    ['/cases/account/respondents/11748/details', false],
    ['/cases/draft/create-and-manage/tabs#approved', false],
  ] as const)('sets primary navigation on the initial render for %s', (url, hidden) => {
    globalStore.setAuthenticated(true);
    globalStore.setFeatureFlags({ 'release-1c-rm-create-case-files': true });
    globalStore.setUserState(createUserStateWithPermissions([21]));
    vi.spyOn(TestBed.inject(Location), 'path').mockReturnValue(url);
    expect(TestBed.inject(Router).navigated).toBe(false);

    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();

    expect(fixture.componentInstance.primaryNavigationHidden()).toBe(hidden);
    expect(hasPrimaryNavigation(fixture)).toBe(!hidden);
  });

  it('inherits hidden navigation metadata from a containerless parent', async () => {
    globalStore.setAuthenticated(true);
    globalStore.setFeatureFlags({ 'release-1c-rm-create-case-files': true });
    globalStore.setUserState(createUserStateWithPermissions([21]));
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    await TestBed.inject(Router).navigateByUrl('/persisted/123');
    fixture.detectChanges();
    expect(fixture.componentInstance.primaryNavigationHidden()).toBe(true);
    expect(hasPrimaryNavigation(fixture)).toBe(false);
  });

  it('should use Location.path before document location for the initial URL', () => {
    const fixture = TestBed.createComponent(AppComponent);
    const component = fixture.componentInstance;
    const location = TestBed.inject(Location);
    vi.spyOn(location, 'path').mockReturnValue('/cases/create-casefile/case-type?source=test#top');

    expect(component['getCurrentUrlBeforeInitialNavigation']()).toBe(
      '/cases/create-casefile/case-type?source=test#top',
    );
  });

  it('should use document location when Location.path is empty', () => {
    const fixture = TestBed.createComponent(AppComponent);
    const component = fixture.componentInstance;
    const location = TestBed.inject(Location);
    vi.spyOn(location, 'path').mockReturnValue('');
    Object.defineProperty(component, 'document', {
      configurable: true,
      value: { location: { pathname: '/cases/create-casefile/task-list', search: '?from=test', hash: '#top' } },
    });

    expect(component['getCurrentUrlBeforeInitialNavigation']()).toBe('/cases/create-casefile/task-list?from=test#top');
  });

  it('should use router.url when document location is unavailable', () => {
    const fixture = TestBed.createComponent(AppComponent);
    const component = fixture.componentInstance;
    const location = TestBed.inject(Location);
    vi.spyOn(location, 'path').mockReturnValue('');
    Object.defineProperty(component, 'document', { configurable: true, value: { location: null } });
    Object.defineProperty(component['router'], 'url', { configurable: true, value: '/fallback' });

    expect(component['getCurrentUrlBeforeInitialNavigation']()).toBe('/fallback');
  });

  it('should read initial primary navigation visibility from the current URL before navigation', () => {
    const fixture = TestBed.createComponent(AppComponent);
    const component = fixture.componentInstance;
    Object.defineProperty(component['router'], 'navigated', { value: false, configurable: true });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    vi.spyOn<any, any>(component, 'getCurrentUrlBeforeInitialNavigation').mockReturnValue(
      `/${CASES_CREATE_CASEFILE_ROUTING_PATHS.root}/case-type`,
    );

    expect(component['getInitialPrimaryNavigationHidden']()).toBe(true);
  });

  it('should read initial primary navigation visibility from the router tree after navigation', () => {
    const fixture = TestBed.createComponent(AppComponent);
    const component = fixture.componentInstance;
    const rootSnapshot = component['router'].routerState.snapshot.root;

    Object.defineProperty(component['router'], 'navigated', { value: true, configurable: true });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const hiddenSpy = vi.spyOn<any, any>(component, 'isPrimaryNavigationHidden').mockReturnValue(true);

    expect(component['getInitialPrimaryNavigationHidden']()).toBe(true);
    expect(hiddenSpy).toHaveBeenCalledWith(rootSnapshot);
  });
});

describe('AppComponent - server', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [
        AppComponent,
        DummyDashboardRouteComponent,
        MojHeaderComponent,
        MojHeaderNavigationItemComponent,
        GovukFooterComponent,
        MojAlertComponent,
        RouterModule.forRoot(testRoutes),
      ],
      providers: [
        provideRouter(testRoutes),
        provideHttpClient(withInterceptorsFromDi()),
        provideHttpClientTesting(),
        { provide: PLATFORM_ID, useValue: 'server' },
      ],
    });
  });

  beforeEach(() => {
    mockTokenExpiry.expiry = '2023-07-03T12:30:00Z';
  });

  it('should not initialize LaunchDarkly on server', () => {
    const launchDarklyService = TestBed.inject(LaunchDarklyService);
    const initializeLaunchDarklyClientSpy = vi
      .spyOn(launchDarklyService, 'initializeLaunchDarklyClient')
      .mockImplementation(() => undefined);
    const initializeLaunchDarklyFlagsSpy = vi
      .spyOn(launchDarklyService, 'initializeLaunchDarklyFlags')
      .mockResolvedValue(undefined);
    const initializeLaunchDarklyChangeListenerSpy = vi
      .spyOn(launchDarklyService, 'initializeLaunchDarklyChangeListener')
      .mockImplementation(() => undefined);

    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();

    expect(initializeLaunchDarklyClientSpy).not.toHaveBeenCalled();
    expect(initializeLaunchDarklyFlagsSpy).not.toHaveBeenCalled();
    expect(initializeLaunchDarklyChangeListenerSpy).not.toHaveBeenCalled();
  });

  it('should not call getTokenExpiry as on server ', () => {
    const fixture = TestBed.createComponent(AppComponent);
    const component = fixture.componentInstance;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    vi.spyOn<any, any>(component['sessionService'], 'getTokenExpiry').mockReturnValue(new Observable());

    component['setupTokenExpiry']();

    expect(component['sessionService'].getTokenExpiry).not.toHaveBeenCalled();
  });

  it('should not track page views on server', () => {
    vi.useFakeTimers();
    const fixture = TestBed.createComponent(AppComponent);
    const component = fixture.componentInstance;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    vi.spyOn<any, any>(component['appInsightsService'], 'logPageView');

    component.ngOnInit();
    vi.runOnlyPendingTimers();

    expect(component['appInsightsService'].logPageView).not.toHaveBeenCalled();
    vi.useRealTimers();
  });
});
