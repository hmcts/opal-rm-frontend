import { CasesDraftCasefileStore } from './flows/cases/cases-draft/stores/cases-draft-casefile.store';
import { createAppConfig } from './app.config';
import { CasesCreateCasefileComponent } from './flows/cases/cases-create-casefile/cases-create-casefile.component';
import { CasesCreateCasefileStore } from './flows/cases/cases-create-casefile/stores/cases-create-casefile.store';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Location } from '@angular/common';
import { AppComponent } from './app.component';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { NavigationEnd, Router, RouterModule, provideRouter } from '@angular/router';
import { HttpClient, provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';
import { DateTime } from 'luxon';
import { By } from '@angular/platform-browser';
import { GovukFooterComponent } from '@hmcts/opal-frontend-common/components/govuk/govuk-footer';
import {
  MojHeaderComponent,
  MojHeaderNavigationItemComponent,
} from '@hmcts/opal-frontend-common/components/moj/moj-header';
import { MojPrimaryNavigationComponent } from '@hmcts/opal-frontend-common/components/moj/moj-primary-navigation';
import { Observable, of } from 'rxjs';
import { DOCUMENT, PLATFORM_ID } from '@angular/core';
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
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const spy = vi.spyOn<any, any>(component, 'handleRedirect').mockImplementation(() => {
      mockDocumentLocation.location.href = SSO_ENDPOINTS.logout;
    });

    component.handleAuthentication();

    expect(spy).toHaveBeenCalled();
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
    ['/cases/account/respondent/11748/authority/change', true],
    ['/cases/account/respondent/11748/authority/change/permission-denied', true],
    ['/cases/account/respondent/11748/case-type/change', true],
    ['/cases/account/respondent/11748/comment/change', true],
    ['/cases/account/applicant/11749/details', false],
    ['/cases/account/applicant/11749/details?source=test#applicant', false],
    ['/cases/account/applicant/11749/note/add', true],
    ['/cases/account/applicant/11749/applicant/change', true],
    ['/cases/account/applicant/11749/applicant/change#bank-details', true],
    ['/cases/account/applicant/11749/applicant/change/permission-denied', true],
    ['/cases/account/applicant/11749/applicant/change/other', false],
    ['/cases/account/minor-creditor/11751/applicant/change', false],
    ['/cases/account/minor-creditor/11751/details#creditor', false],
    ['/cases/account/minor-creditor/11751/note/add', true],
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

it('removes the dirty casefile editor before navigating to sign in', async () => {
  const canLeave = () => window.dispatchEvent(new Event('beforeunload', { cancelable: true }));
  const replace = vi.fn(canLeave);
  const browser = new Proxy(document, {
    get(target, key) {
      if (key === 'location') return { ...target.location, replace };
      const value = Reflect.get(target, key);
      return typeof value === 'function' ? value.bind(target) : value;
    },
  });
  TestBed.configureTestingModule({
    providers: [
      CasesDraftCasefileStore,
      ...createAppConfig([{ path: 'edit', component: CasesCreateCasefileComponent }]).providers,
      provideHttpClientTesting(),
      { provide: DOCUMENT, useValue: browser },
    ],
  });
  const store = TestBed.inject(GlobalStore);
  store.setSsoEnabled(true);
  store.setAuthenticated(true);
  const fixture = TestBed.createComponent(AppComponent);
  fixture.detectChanges();
  await TestBed.inject(Router).navigateByUrl('/edit');
  fixture.detectChanges();
  TestBed.inject(CasesCreateCasefileStore).setUnsavedChanges(true);
  expect(canLeave()).toBe(false);
  const url = '/opal-maintenance-service/save';
  const http = TestBed.inject(HttpTestingController);
  http.expectOne('/session/expiry').flush({ expiry: null, warningThresholdInMilliseconds: null });
  const error = vi.fn();
  TestBed.inject(HttpClient).post(url, {}).subscribe({ error });
  const save = await vi.waitFor(() => http.expectOne({ method: 'POST', url }));
  save.flush(null, { status: 401, statusText: 'Unauthorized', headers: { 'X-Opal-Session': 'sign-in' } });
  expect(error).toHaveBeenCalledOnce();
  fixture.detectChanges();
  TestBed.tick();
  expect(replace).toHaveBeenCalledExactlyOnceWith('/sso/login');
  expect(replace).toHaveReturnedWith(true);
  expect(fixture.nativeElement.querySelector('router-outlet')).toBeNull();
  http.verify();
});
