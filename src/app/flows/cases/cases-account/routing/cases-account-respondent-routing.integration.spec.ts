import { CasesAccountNoteAddComponent } from '../cases-account-note-add/cases-account-note-add.component';
import { CasesAccountRespondentDetailsComponent } from '../cases-account-respondent-details/cases-account-respondent-details.component';
import { GLOBAL_ERROR_STATE } from '@hmcts/opal-frontend-common/stores/global/constants';
import { RESPONDENT_AUTHORITY_MOCKS as authorityMocks } from '../../../services/opal-maintenance-service/mocks/opal-maintenance-respondent-authority.mock';
import { RESPONDENT_ACCOUNT_PARTY_MOCK } from '../../../services/opal-maintenance-service/mocks/opal-maintenance-respondent-party.mock';
import { HttpResponse } from '@angular/common/http';
import { Location } from '@angular/common';
import { provideLocationMocks } from '@angular/common/testing';
import { Component, PLATFORM_ID, provideZonelessChangeDetection, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By, Title } from '@angular/platform-browser';
import {
  ActivatedRoute,
  type ActivatedRouteSnapshot,
  convertToParamMap,
  GuardsCheckStart,
  provideRouter,
  ResolveStart,
  Router,
  UrlTree,
} from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routing as commonRouting } from '@hmcts/opal-frontend-common/pages';
import { AuthService } from '@hmcts/opal-frontend-common/services/auth-service';
import { LaunchDarklyService } from '@hmcts/opal-frontend-common/services/launch-darkly-service';
import { OpalUserService } from '@hmcts/opal-frontend-common/services/opal-user-service';
import { GlobalStore } from '@hmcts/opal-frontend-common/stores/global';
import { filter, firstValueFrom, of, Subject } from 'rxjs';
import { routing } from '@routing/pages/pages.routes';
import { PERMISSIONS } from '@app/constants/permissions.constant';
import { OPAL_USER_STATE_MOCK } from '@hmcts/opal-frontend-common/services/opal-user-service/mocks';
import {
  RESPONDENT_ACCOUNT_AT_A_GLANCE_MOCK,
  RESPONDENT_ACCOUNT_ETAG,
  RESPONDENT_ACCOUNT_HEADER_MOCK,
} from '../../../services/opal-maintenance-service/mocks/opal-maintenance-respondent-account.mock';
import { OpalMaintenanceService } from '../../../services/opal-maintenance-service/opal-maintenance.service';
import type { AccountEditorRouteLoad } from './interfaces/account-editor-route-load.interface';
import type { AccountNoteAddEntry } from '../interfaces/account-note-add-entry.interface';
import type { AccountNoteHeader } from './interfaces/account-note-header.interface';
import { AccountDetailsReadService } from '../services/account-details-read.service';
import {
  respondentChangePermissionGuard,
  respondentAccountDetailsGuard,
} from './guards/respondent-account-details.guard';

@Component({ selector: 'app-test-respondent-access-denied', template: 'Access denied' })
class AccessDeniedPage {}

@Component({ selector: 'app-test-respondent-account-created', template: 'Account created' })
class AccountCreatedPage {}

@Component({ selector: 'app-test-respondent-sign-in', template: 'Sign in' })
class SignInPage {}

describe('Respondent account routes', () => {
  const key = 'release-1c-rm-account-details';
  const root = '/cases/account/respondent/11748';
  const destinations = [
    'details',
    'note/add',
    'note/add/permission-denied',
    'case-type/change',
    'case-type/change/permission-denied',
    'comment/change',
    'comment/change/permission-denied',
    'details#authority',
    'authority/change',
    'authority/change/permission-denied',
  ];
  const flags = signal<Record<string, boolean>>({});
  const currentUser = signal<typeof OPAL_USER_STATE_MOCK>({ ...OPAL_USER_STATE_MOCK, business_unit_users: [] });
  const initializeFlags = vi.fn<() => Promise<void>>();
  const initializeClient = vi.fn();
  const authenticated = vi.fn(() => of(true));
  const userState = vi.fn(() => of({ status: 'active' }));
  const patchCase = vi.fn<OpalMaintenanceService['patchRespondentAccountCaseInformation']>();
  const getHeader = vi.fn(() => of({ body: RESPONDENT_ACCOUNT_HEADER_MOCK, etag: RESPONDENT_ACCOUNT_ETAG }));
  const viewUserState = {
    business_unit_users: [
      {
        business_unit_id: RESPONDENT_ACCOUNT_HEADER_MOCK.businessUnitId,
        permissions: [
          { permission_id: PERMISSIONS['search-and-view-accounts'] },
          { permission_id: PERMISSIONS['account-maintenance'] },
          { permission_id: 32 },
        ],
      },
    ],
  };
  const getParty = vi.fn(() => of({ body: RESPONDENT_ACCOUNT_PARTY_MOCK, etag: RESPONDENT_ACCOUNT_ETAG }));
  const getSummary = vi.fn(() => of({ body: RESPONDENT_ACCOUNT_AT_A_GLANCE_MOCK, etag: RESPONDENT_ACCOUNT_ETAG }));

  const getAuthority = vi.fn((id: number) =>
    of({ body: { ...authorityMocks.populated, respondentAccountId: id }, etag: RESPONDENT_ACCOUNT_ETAG }),
  );

  beforeEach(() => {
    flags.set({});
    currentUser.set({
      ...OPAL_USER_STATE_MOCK,
      business_unit_users: [
        {
          ...OPAL_USER_STATE_MOCK.business_unit_users[0],
          ...viewUserState.business_unit_users[0],
          permissions: viewUserState.business_unit_users[0].permissions.map((permission) => ({
            ...permission,
            permission_name: 'Synthetic permission',
          })),
        },
      ],
    });
    initializeFlags.mockReset().mockResolvedValue(undefined);
    initializeClient.mockClear();
    authenticated.mockReset().mockReturnValue(of(true));
    userState.mockReset().mockReturnValue(of({ status: 'active' }));
    patchCase.mockReset().mockReturnValue(of(new HttpResponse({ status: 204 })));
    getHeader.mockReset();
    getSummary.mockReset();
    getParty.mockReset();
    getAuthority.mockReset();

    const account = routing.find((route) => route.path === 'cases/account');
    const error = commonRouting.find((route) => route.path === 'error/internal-server')!;
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        provideLocationMocks(),
        { provide: AuthService, useValue: { checkAuthenticated: authenticated } },
        { provide: OpalUserService, useValue: { getLoggedInUserState: userState, clearUserStateCache: vi.fn() } },
        {
          provide: GlobalStore,
          useValue: {
            featureFlags: flags,
            ssoEnabled: () => false,
            userState: currentUser,
            bannerError: () => GLOBAL_ERROR_STATE,
          },
        },
        {
          provide: LaunchDarklyService,
          useValue: {
            initializeLaunchDarklyFlags: initializeFlags,
            initializeLaunchDarklyClient: initializeClient,
          },
        },
        {
          provide: OpalMaintenanceService,
          useValue: {
            getRespondentAccountHeaderSummary: getHeader,
            patchRespondentAccountCaseInformation: patchCase,
            getAuthorityDetails: getAuthority,
            getCurrentCentralAuthorities: () => of({ count: 0, refData: [] }),
            getRespondentAccountAtAGlance: getSummary,
            getRespondentDetails: getParty,
          },
        },
        provideRouter([
          ...(account ? [account] : []),
          { path: 'access-denied', component: AccessDeniedPage },
          commonRouting.find((route) => route.path === 'error/permission-denied')!,
          { path: 'account-created', component: AccountCreatedPage },
          { path: 'blocked', component: AccessDeniedPage, canActivate: [() => false] },
          { path: 'sign-in', component: SignInPage },
          error,
        ]),
      ],
    });
  });

  function expectNoAccountReads(): void {
    expect(getHeader).not.toHaveBeenCalled();
    expect(getSummary).not.toHaveBeenCalled();
    expect(getAuthority).not.toHaveBeenCalled();
    expect(getParty).not.toHaveBeenCalled();
  }

  it.each(destinations)('blocks direct %s when the flag is false or unresolved', async (child) => {
    const harness = await RouterTestingHarness.create();
    for (const value of [false, undefined]) {
      flags.set(value === undefined ? {} : { [key]: value });
      await harness.navigateByUrl(root + '/' + child);
      expect(TestBed.inject(Router).url).toBe('/access-denied');
      expectNoAccountReads();
    }
  });

  it('cancels unresolved SSR entry before the SDK or account reads start', async () => {
    TestBed.overrideProvider(PLATFORM_ID, { useValue: 'server' });
    await RouterTestingHarness.create();
    const router = TestBed.inject(Router);
    expect(await router.navigateByUrl(root + '/details#authority')).toBe(false);
    expect(router.url).toBe('/');
    expect(initializeFlags).not.toHaveBeenCalled();
    expect(initializeClient).not.toHaveBeenCalled();
    expectNoAccountReads();
  });

  it.each([true, false])('uses the resolved SSR flag %s without starting the SDK', async (enabled) => {
    TestBed.overrideProvider(PLATFORM_ID, { useValue: 'server' });
    flags.set({ [key]: enabled });
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(root + '/note/add/permission-denied');
    expect(TestBed.inject(Router).url).toBe(enabled ? root + '/note/add/permission-denied' : '/access-denied');
    expect(initializeFlags).not.toHaveBeenCalled();
    expect(initializeClient).not.toHaveBeenCalled();
    expectNoAccountReads();
  });

  it('accepts the parent account ID when the child snapshot has no inherited parameters', async () => {
    TestBed.overrideProvider(PLATFORM_ID, { useValue: 'server' });
    flags.set({ [key]: true });
    const router = TestBed.inject(Router);
    const route = {
      paramMap: convertToParamMap({}),
      parent: { paramMap: convertToParamMap({ respondentAccountId: '11748' }) },
    } as ActivatedRouteSnapshot;

    const result = await TestBed.runInInjectionContext(() =>
      respondentAccountDetailsGuard(route, router.routerState.snapshot),
    );

    expect(result).toBe(true);
  });

  it('redirects to the shared error page if the enabled route has no account ID', async () => {
    TestBed.overrideProvider(PLATFORM_ID, { useValue: 'server' });
    flags.set({ [key]: true });
    const router = TestBed.inject(Router);
    const route = { paramMap: convertToParamMap({}), parent: null } as ActivatedRouteSnapshot;

    const result = await TestBed.runInInjectionContext(() =>
      respondentAccountDetailsGuard(route, router.routerState.snapshot),
    );

    expect(result).toBeInstanceOf(UrlTree);
    expect(result?.toString()).toBe('/error/internal-server');
  });

  it('cancels Change activation when the account read reports a terminal redirect', async () => {
    TestBed.configureTestingModule({
      providers: [{ provide: AccountDetailsReadService, useValue: { read: () => of({ status: 'unavailable' }) } }],
    });
    const route = {
      paramMap: convertToParamMap({}),
      parent: { paramMap: convertToParamMap({ respondentAccountId: '11748' }) },
    } as ActivatedRouteSnapshot;
    const outcome = TestBed.runInInjectionContext(() =>
      respondentChangePermissionGuard(route, TestBed.inject(Router).routerState.snapshot),
    );
    expect(await firstValueFrom(outcome as import('rxjs').Observable<boolean>)).toBe(false);
    expectNoAccountReads();
  });

  it.each([
    [[], false, false],
    [[7], true, false],
    [[32], false, true],
    [[7, 32], true, true],
  ] as const)('controls the menu and note action independently for %j', async (grants, change, note) => {
    flags.set({ [key]: true });
    const unit = currentUser().business_unit_users[0];
    currentUser.set({
      ...currentUser(),
      business_unit_users: [
        { ...unit, permissions: [6, ...grants].map((permission_id) => ({ permission_id, permission_name: 'Test' })) },
      ],
    });
    const harness = await RouterTestingHarness.create(root + '/details');
    const page = harness.routeNativeElement!;
    expect(!!page.querySelector('#respondent-account-add-note')).toBe(note);
    expect(!!page.querySelector('#respondent-account-more-actions')).toBe(change);
    expect(!!page.querySelector('#respondent-account-change-case-type')).toBe(change);
  });

  it('checks the owning unit for header actions when entering the Respondent tab with a retained Header', async () => {
    flags.set({ [key]: true });
    TestBed.overrideProvider(GlobalStore, {
      useValue: {
        featureFlags: flags,
        bannerError: () => GLOBAL_ERROR_STATE,
        ssoEnabled: () => false,
        userState: () => ({
          business_unit_users: [
            { permissions: [{ permission_id: PERMISSIONS['search-and-view-accounts'] }] },
            {
              business_unit_id: RESPONDENT_ACCOUNT_HEADER_MOCK.businessUnitId + 1,
              permissions: [{ permission_id: PERMISSIONS['account-maintenance'] }, { permission_id: 32 }],
            },
          ],
        }),
      },
    });
    const harness = await RouterTestingHarness.create(root + '/details');
    await harness.navigateByUrl(root + '/details#respondent');
    const page = harness.routeNativeElement!;
    expect(page.querySelector('#respondent-account-add-note')?.getAttribute('href')).toBe(
      root + '/note/add/permission-denied',
    );
    expect(page.querySelector('#respondent-account-change-case-type')?.getAttribute('href')).toBe(
      root + '/case-type/change/permission-denied',
    );
    expect(getHeader).toHaveBeenCalledTimes(1);
    expect(getParty).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['', 'at-a-glance'],
    ['#respondent', 'respondent'],
    ['#authority', 'authority'],
    ['#not-a-tab', 'at-a-glance'],
  ])('opens details with %s and selects the %s panel', async (fragment, tab) => {
    flags.set({ [key]: true });
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(root + '/details' + fragment);
    const page = harness.routeNativeElement;
    expect(page?.querySelector('a[aria-current="page"]')?.id).toBe('respondent-account-tab-' + tab);
    expect(page?.querySelector('#respondent-account-panel-' + tab)).toBeTruthy();
    expect(getHeader).toHaveBeenCalledExactlyOnceWith(11748);
    if (tab === 'at-a-glance') {
      expect(getSummary).toHaveBeenCalledExactlyOnceWith(11748);
    } else {
      expect(getSummary).not.toHaveBeenCalled();
      if (tab === 'respondent')
        expect(getParty).toHaveBeenCalledExactlyOnceWith(
          11748,
          RESPONDENT_ACCOUNT_HEADER_MOCK.respondentAccountPartyId,
        );
    }
  });

  it.each([true, false])(
    'uses the linked Applicant account ID when permitted and an Applicant exists (%s)',
    async (hasApplicant) => {
      const applicant = hasApplicant ? RESPONDENT_ACCOUNT_AT_A_GLANCE_MOCK.applicant : null;
      currentUser.set({
        ...OPAL_USER_STATE_MOCK,
        business_unit_users: [
          {
            ...OPAL_USER_STATE_MOCK.business_unit_users[0],
            permissions: [
              {
                permission_id: PERMISSIONS['search-and-view-accounts'],
                permission_name: 'Search and View Accounts',
              },
            ],
          },
        ],
      });
      getSummary.mockReturnValueOnce(
        of({
          body: { ...RESPONDENT_ACCOUNT_AT_A_GLANCE_MOCK, applicant },
          etag: RESPONDENT_ACCOUNT_ETAG,
        }),
      );
      flags.set({ [key]: true });

      const harness = await RouterTestingHarness.create(root + '/details');
      const link = harness.routeNativeElement?.querySelector('#respondent-account-applicant-heading + hr ~ dl a');
      if (applicant) {
        expect(link?.getAttribute('href')).toBe(`/cases/account/applicant/${applicant.accountId}/details`);
        expect(link?.textContent?.trim()).toBe(applicant.accountNumber);
      } else {
        expect(link).toBeNull();
      }
    },
  );

  it('selects and reloads At a glance on empty fragment entry and return from Respondent', async () => {
    flags.set({ [key]: true });
    const details = root + '/details';
    const harness = await RouterTestingHarness.create(details + '#');
    const router = TestBed.inject(Router);
    const currentTab = () => harness.routeNativeElement?.querySelector('a[aria-current="page"]')?.textContent?.trim();
    expect(router.routerState.snapshot.root.fragment).toBe('');
    expect(currentTab()).toBe('At a glance');
    expect(getSummary).toHaveBeenCalledExactlyOnceWith(11748);
    expect(getParty).not.toHaveBeenCalled();
    expect(getAuthority).not.toHaveBeenCalled();

    await harness.navigateByUrl(details + '#respondent');
    expect(currentTab()).toBe('Respondent');
    expect(getParty).toHaveBeenCalledOnce();
    expect(getSummary).toHaveBeenCalledOnce();

    await harness.navigateByUrl(details + '#');
    expect(router.routerState.snapshot.root.fragment).toBe('');
    expect(currentTab()).toBe('At a glance');
    expect(getSummary.mock.calls).toEqual([[11748], [11748]]);
    expect(getParty).toHaveBeenCalledOnce();
    expect(getAuthority).not.toHaveBeenCalled();
  });

  it('reloads At a glance on re-entry and compares its version against the retained Header', async () => {
    const updatedComment = 'Updated synthetic account comment.';
    const returningSummary = new Subject<{ body: typeof RESPONDENT_ACCOUNT_AT_A_GLANCE_MOCK; etag: string }>();
    getSummary.mockReturnValueOnce(of({ body: RESPONDENT_ACCOUNT_AT_A_GLANCE_MOCK, etag: RESPONDENT_ACCOUNT_ETAG }));
    getSummary.mockReturnValueOnce(returningSummary.asObservable());
    flags.set({ [key]: true });
    const harness = await RouterTestingHarness.create(root + '/details#authority');
    expect(getHeader).toHaveBeenCalledExactlyOnceWith(11748);
    expect(getSummary).not.toHaveBeenCalled();

    await harness.navigateByUrl(root + '/details');
    const page = harness.routeNativeElement!;
    expect(page.querySelectorAll('app-cases-account-summary-header')).toHaveLength(1);
    const header = page.querySelector('#respondent-account-header');
    const status = page.querySelector('#respondent-account-read-status');
    const summaryPanel = () => page.querySelector('#respondent-account-panel-at-a-glance');
    const warning = () => page.querySelector('#respondent-account-freshness-warning');
    expect(summaryPanel()?.textContent).toContain('Synthetic account comment.');
    expect(warning()).toBeNull();

    await harness.navigateByUrl(root + '/details#authority');
    await harness.navigateByUrl(root + '/details');
    expect(status?.tagName).toBe('OUTPUT');
    expect(status?.getAttribute('aria-live')).toBe('polite');
    expect(status?.textContent?.trim()).toBe('Loading account details');
    expect(harness.routeNativeElement?.querySelector('#respondent-account-header')).toBe(header);

    returningSummary.next({
      body: { ...RESPONDENT_ACCOUNT_AT_A_GLANCE_MOCK, comment: updatedComment },
      etag: '"updated-summary"',
    });
    returningSummary.complete();
    TestBed.tick();

    expect(summaryPanel()?.textContent).toContain(updatedComment);
    expect(page.querySelector('#respondent-account-read-status')).toBe(status);
    expect(status?.textContent?.trim()).toBe('');
    expect(warning()?.textContent).toContain('Some information on this page may be out of date.');
    expect(harness.routeNativeElement?.querySelector('#respondent-account-header')).toBe(header);
    expect(getHeader).toHaveBeenCalledExactlyOnceWith(11748);
    expect(getSummary.mock.calls).toEqual([[11748], [11748]]);
  });

  it('resolves the new Header when the Details route is reused for a different account', async () => {
    getHeader.mockReturnValueOnce(of({ body: RESPONDENT_ACCOUNT_HEADER_MOCK, etag: RESPONDENT_ACCOUNT_ETAG }));
    getHeader.mockReturnValueOnce(
      of({
        body: { ...RESPONDENT_ACCOUNT_HEADER_MOCK, respondentAccountId: 11749, accountNumber: 'RM0011749' },
        etag: '"11749"',
      }),
    );
    flags.set({ [key]: true });
    const harness = await RouterTestingHarness.create(root + '/details#authority');
    const detailsPage = () =>
      harness.routeDebugElement!.query(By.directive(CasesAccountRespondentDetailsComponent))
        .nativeElement as HTMLElement;
    const initialPage = detailsPage();
    await harness.navigateByUrl('/cases/account/respondent/11749/details#authority');

    expect(detailsPage()).toBe(initialPage);
    expect(initialPage?.querySelector('#respondent-account-number')?.textContent?.trim()).toBe('RM0011749');
    expect(getHeader.mock.calls).toEqual([[11748], [11749]]);
    expect(getSummary).not.toHaveBeenCalled();
    expect(getAuthority.mock.calls).toEqual([[11748], [11749]]);
    expect(getParty).not.toHaveBeenCalled();
  });

  it('renders only the Details shell on the server and defers account reads to the browser', async () => {
    TestBed.overrideProvider(PLATFORM_ID, { useValue: 'server' });
    flags.set({ [key]: true });
    const detailsUrl = root + '/details';
    const harness = await RouterTestingHarness.create(detailsUrl);

    expect(TestBed.inject(Router).url).toBe(detailsUrl);
    expect(window.dispatchEvent(new Event('beforeunload', { cancelable: true }))).toBe(true);
    expect(harness.routeNativeElement?.querySelector('h1')?.textContent?.trim()).toBe('Respondent account details');
    expect(harness.routeNativeElement?.querySelector('#respondent-account-number')).toBeNull();
    expect(
      harness.routeNativeElement?.querySelector('app-cases-account-respondent-details-at-a-glance-tab'),
    ).toBeNull();
    expectNoAccountReads();
  });

  it('resolves Header then At a glance before activating Details and renders both results', async () => {
    const pendingHeader = new Subject<{ body: typeof RESPONDENT_ACCOUNT_HEADER_MOCK; etag: string }>();
    const pendingSummary = new Subject<{ body: typeof RESPONDENT_ACCOUNT_AT_A_GLANCE_MOCK; etag: string }>();
    let startSummary!: () => void;
    const summaryStarted = new Promise<void>((resolve) => {
      startSummary = resolve;
    });
    getHeader.mockReturnValueOnce(pendingHeader.asObservable());
    getSummary.mockImplementationOnce(() => {
      startSummary();
      return pendingSummary.asObservable();
    });
    flags.set({ [key]: true });
    const harness = await RouterTestingHarness.create();
    const router = TestBed.inject(Router);
    const resolving = firstValueFrom(router.events.pipe(filter((event) => event instanceof ResolveStart)));
    const navigation = router.navigateByUrl(root + '/details');
    await resolving;

    expect(getHeader).toHaveBeenCalledExactlyOnceWith(11748);
    expect(router.url).toBe('/');
    expect(harness.routeNativeElement).toBeNull();
    expect(getSummary).not.toHaveBeenCalled();

    pendingHeader.next({ body: RESPONDENT_ACCOUNT_HEADER_MOCK, etag: RESPONDENT_ACCOUNT_ETAG });
    pendingHeader.complete();
    await summaryStarted;
    expect(getSummary).toHaveBeenCalledExactlyOnceWith(11748);
    expect(router.url).toBe('/');
    expect(harness.routeNativeElement).toBeNull();

    pendingSummary.next({ body: RESPONDENT_ACCOUNT_AT_A_GLANCE_MOCK, etag: RESPONDENT_ACCOUNT_ETAG });
    pendingSummary.complete();
    expect(await navigation).toBe(true);
    harness.detectChanges();
    const page = harness.routeNativeElement!;

    expect(page.querySelector('#respondent-account-number')?.textContent?.trim()).toBe('RM0011748');
    expect(page.querySelector('opal-lib-custom-summary-metric-bar')?.textContent).toContain('£125.50');
    expect(page.querySelector('#respondent-account-add-note')).not.toBeNull();
    expect(getSummary).toHaveBeenCalledExactlyOnceWith(11748);
    expect(page.querySelector('#respondent-account-panel-at-a-glance')?.textContent).toContain(
      'Synthetic account comment.',
    );
  });

  it('renders Refresh inline and keeps the link unavailable until both matching reads complete', async () => {
    const refreshedHeader = new Subject<{ body: typeof RESPONDENT_ACCOUNT_HEADER_MOCK; etag: string }>();
    const refreshedSummary = new Subject<{ body: typeof RESPONDENT_ACCOUNT_AT_A_GLANCE_MOCK; etag: string }>();
    getHeader
      .mockReturnValueOnce(of({ body: RESPONDENT_ACCOUNT_HEADER_MOCK, etag: RESPONDENT_ACCOUNT_ETAG }))
      .mockReturnValueOnce(refreshedHeader.asObservable());
    getSummary
      .mockReturnValueOnce(of({ body: RESPONDENT_ACCOUNT_AT_A_GLANCE_MOCK, etag: '"stale-summary"' }))
      .mockReturnValueOnce(refreshedSummary.asObservable());
    flags.set({ [key]: true });
    const harness = await RouterTestingHarness.create(root + '/details');
    const page = harness.routeNativeElement!;
    const refresh = page.querySelector<HTMLAnchorElement>('#respondent-account-refresh')!;
    const status = page.querySelector('#respondent-account-read-status');
    expect(refresh.tagName).toBe('A');
    expect(refresh.getAttribute('role')).toBe('link');
    expect(refresh.closest('opal-lib-moj-alert-content-text')?.textContent).toContain(
      'Some information on this page may be out of date. Refresh',
    );
    expect(status?.textContent?.trim()).toBe('');
    expect(refresh.hasAttribute('aria-disabled')).toBe(false);

    refresh.focus();
    refresh.dispatchEvent(new KeyboardEvent('keyup', { key: 'Enter', bubbles: true }));
    TestBed.tick();
    expect(status?.tagName).toBe('OUTPUT');
    expect(status?.getAttribute('aria-live')).toBe('polite');
    expect(status?.textContent?.trim()).toBe('');
    expect(refresh.getAttribute('aria-disabled')).toBe('true');
    expect(document.activeElement).toBe(refresh);
    refresh.click();
    expect(getHeader).toHaveBeenCalledTimes(2);
    expect(getSummary).toHaveBeenCalledTimes(1);

    refreshedHeader.next({ body: RESPONDENT_ACCOUNT_HEADER_MOCK, etag: '"refreshed"' });
    refreshedHeader.complete();
    TestBed.tick();
    expect(getSummary).toHaveBeenCalledTimes(2);
    expect(status?.textContent?.trim()).toBe('');
    expect(refresh.getAttribute('aria-disabled')).toBe('true');
    expect(page.querySelector('#respondent-account-freshness-confirmation')).toBeNull();

    refreshedSummary.next({ body: RESPONDENT_ACCOUNT_AT_A_GLANCE_MOCK, etag: '"refreshed"' });
    refreshedSummary.complete();
    TestBed.tick();
    expect(page.querySelector('#respondent-account-read-status')).toBe(status);
    expect(status?.textContent?.trim()).toBe('');
    expect(page.querySelector('#respondent-account-refresh')).toBeNull();
    expect(page.querySelector('#respondent-account-freshness-confirmation')?.textContent).toContain(
      'Information is up to date',
    );
  });

  it.each([undefined, null, ' \n '])('offers Add comment for an absent or blank comment (%j)', async (comment) => {
    const sparse = of({
      body: { ...RESPONDENT_ACCOUNT_AT_A_GLANCE_MOCK, applicant: null, comment },
      etag: RESPONDENT_ACCOUNT_ETAG,
    });
    getSummary.mockReturnValueOnce(sparse).mockReturnValueOnce(sparse);
    flags.set({ [key]: true });
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(root + '/details');
    TestBed.tick();
    const page = harness.routeNativeElement!;
    const applicant = page.querySelector('[aria-labelledby="respondent-account-applicant-heading"]');
    const emptyValues = Array.from(applicant?.querySelectorAll('dd .govuk-visually-hidden') ?? []);
    expect(emptyValues.map((value) => value.textContent)).toEqual(['No data', 'No data']);
    expect(applicant?.querySelector('#respondent-account-applicant-restriction')).toBeNull();

    const addComment = page.querySelector<HTMLAnchorElement>('#respondent-account-change-comment')!;
    expect(addComment.textContent?.trim()).toBe('Add comment');
    addComment.click();
    await harness.fixture.whenStable();
    TestBed.tick();

    expect(TestBed.inject(Router).url).toBe(root + '/comment/change');
    expect(harness.routeNativeElement?.querySelector('h1')?.textContent).toBe('Comment');
    expect(harness.routeNativeElement?.querySelector('textarea')?.value).toBe('');
  });

  it('opens a denial and builds Go back from the account and validated origin', async () => {
    flags.set({ [key]: true });
    const harness = await RouterTestingHarness.create();
    const router = TestBed.inject(Router);
    await router.navigateByUrl(root + '/note/add/permission-denied', { info: { returnTab: 'authority' } });
    harness.detectChanges();
    await harness.fixture.whenStable();
    const cancel = () => harness.routeNativeElement?.querySelector('#respondent-account-placeholder-cancel');
    expect(cancel()?.getAttribute('href')).toBe(root + '/details#authority');
    expect(document.activeElement).toBe(harness.routeNativeElement?.querySelector('h1'));

    await router.navigateByUrl(root + '/case-type/change/permission-denied', { info: { returnTab: 'invalid' } });
    harness.detectChanges();
    expect(cancel()?.getAttribute('href')).toBe(root + '/details');

    await harness.navigateByUrl(root + '/comment/change/permission-denied');
    expect(cancel()?.getAttribute('href')).toBe(root + '/details');
    expectNoAccountReads();
  });

  it.each([
    ['note/add/permission-denied', '#authority', '#respondent-account-add-note', 'You do not have permission for this'],
    [
      'case-type/change/permission-denied',
      '#authority',
      '#respondent-account-change-case-type',
      'You do not have permission for this',
    ],
    ['comment/change', '', '#respondent-account-change-comment', 'Comment'],
  ])('restores the action context on browser Back and Forward for %s', async (child, origin, link, heading) => {
    flags.set({ [key]: true });
    if (child.endsWith('/permission-denied')) {
      getHeader.mockReturnValue(
        of({ body: { ...RESPONDENT_ACCOUNT_HEADER_MOCK, businessUnitId: 9 }, etag: RESPONDENT_ACCOUNT_ETAG }),
      );
    }
    const detailsUrl = root + '/details' + origin;
    const actionUrl = root + '/' + child;
    const harness = await RouterTestingHarness.create(detailsUrl);
    await harness.fixture.whenStable();
    harness.detectChanges();
    const router = TestBed.inject(Router);
    const location = TestBed.inject(Location);
    router.setUpLocationChangeListener();

    const action = harness.routeNativeElement?.querySelector<HTMLAnchorElement>(link);
    expect(action?.getAttribute('href')).toBe(actionUrl);
    action!.click();
    await vi.waitFor(() => expect(router.url).toBe(actionUrl));
    harness.detectChanges();
    const cancel = () =>
      harness.routeNativeElement?.querySelector<HTMLAnchorElement>(
        child === 'comment/change' ? '#cancel-comment' : '#respondent-account-placeholder-cancel',
      );
    expect(cancel()?.getAttribute('href')).toBe(detailsUrl);

    location.back();
    await vi.waitFor(() => expect(router.url).toBe(detailsUrl));
    location.forward();
    await vi.waitFor(() => expect(router.url).toBe(actionUrl));
    harness.detectChanges();
    expect(cancel()?.getAttribute('href')).toBe(detailsUrl);
    expect(harness.routeNativeElement?.querySelector('h1')?.textContent).toBe(heading);

    cancel()!.click();
    await vi.waitFor(() => expect(router.url).toBe(detailsUrl));
    location.back();
    await vi.waitFor(() => expect(router.url).toBe(actionUrl));
    harness.detectChanges();
    expect(cancel()?.getAttribute('href')).toBe(detailsUrl);
    expect(harness.routeNativeElement?.querySelector('h1')?.textContent).toBe(heading);

    // Recreate the account shell on history navigation from a different section.
    await harness.navigateByUrl('/account-created');
    expect(router.url).toBe('/account-created');
    location.back();
    await vi.waitFor(() => expect(router.url).toBe(actionUrl));
    harness.detectChanges();
    expect(cancel()?.getAttribute('href')).toBe(detailsUrl);
    location.forward();
    await vi.waitFor(() => expect(router.url).toBe('/account-created'));
    location.back();
    await vi.waitFor(() => expect(router.url).toBe(actionUrl));
    harness.detectChanges();
    cancel()!.click();
    await vi.waitFor(() => expect(router.url).toBe(detailsUrl));
  });

  it.each([
    { etag: RESPONDENT_ACCOUNT_ETAG, warning: false },
    { etag: '"stale-summary"', warning: true },
  ])('handles focus after Cancel with an out-of-date warning of $warning', async ({ etag, warning }) => {
    flags.set({ [key]: true });
    getSummary.mockReturnValueOnce(of({ body: RESPONDENT_ACCOUNT_AT_A_GLANCE_MOCK, etag }));
    const harness = await RouterTestingHarness.create(root + '/note/add');
    const cancel = harness.routeNativeElement!.querySelector<HTMLAnchorElement>('#cancel-note')!;
    cancel.focus();
    expect(document.activeElement).toBe(cancel);

    cancel.click();
    const router = TestBed.inject(Router);
    await vi.waitFor(() => expect(router.url).toBe(root + '/details'));
    harness.detectChanges();
    await harness.fixture.whenStable();

    const page = harness.routeNativeElement!;
    const heading = page.querySelector('#respondent-account-heading');
    expect(heading).not.toBeNull();
    expect(page.querySelector('#respondent-account-freshness-warning') !== null).toBe(warning);
    expect(document.activeElement).toBe(warning ? document.body : heading);
  });

  it.each(['', '#respondent', '#authority'])('keeps %s on a late case type denial', async (origin) => {
    flags.set({ [key]: true });
    const harness = await RouterTestingHarness.create(root + '/details' + origin);
    await harness.fixture.whenStable();
    harness.detectChanges();
    const link = harness.routeNativeElement!.querySelector<HTMLAnchorElement>('#respondent-account-change-case-type')!;
    expect(link.getAttribute('href')).toBe(root + '/case-type/change');
    getHeader.mockReturnValueOnce(
      of({ body: { ...RESPONDENT_ACCOUNT_HEADER_MOCK, businessUnitId: 9 }, etag: RESPONDENT_ACCOUNT_ETAG }),
    );
    link.click();
    const router = TestBed.inject(Router);
    await vi.waitFor(() => expect(router.url).toBe(root + '/case-type/change/permission-denied'));
    harness.detectChanges();
    expect(getHeader).toHaveBeenCalledTimes(2);
    expect(harness.routeNativeElement?.querySelector('form')).toBeNull();
    const back = harness.routeNativeElement!.querySelector<HTMLAnchorElement>(
      '#respondent-account-placeholder-cancel',
    )!;
    expect(back.getAttribute('href')).toBe(root + '/details' + origin);
    back.click();
    await vi.waitFor(() => expect(router.url).toBe(root + '/details' + origin));
  });

  it('ignores the previous tab on a denied case type page reload', async () => {
    flags.set({ [key]: true });
    const url = root + '/case-type/change/permission-denied';
    TestBed.inject(Location).replaceState(url, '', { returnTab: 'authority' });
    const harness = await RouterTestingHarness.create();
    const router = TestBed.inject(Router);
    router.initialNavigation();
    await vi.waitFor(() => expect(router.url).toBe(url));
    harness.detectChanges();
    expectNoAccountReads();
    const link = harness.routeNativeElement!.querySelector<HTMLAnchorElement>(
      '#respondent-account-placeholder-cancel',
    )!;
    expect(link.getAttribute('href')).toBe(root + '/details');
    link.click();
    await vi.waitFor(() => expect(router.url).toBe(root + '/details'));
  });

  it.each([false, true])(
    'returns to At a glance and consumes only a changed case type receipt (changed %s)',
    async (changed) => {
      flags.set({ [key]: true });
      const harness = await RouterTestingHarness.create(root + '/case-type/change');
      await harness.fixture.whenStable();
      harness.detectChanges();
      const form = harness.routeNativeElement!;
      if (changed) form.querySelector<HTMLInputElement>('#caseType-1')!.click();
      const unload = new Event('beforeunload', { cancelable: true });
      window.dispatchEvent(unload);
      expect(unload.defaultPrevented).toBe(changed);
      form.querySelector<HTMLButtonElement>('#save-case-type')!.click();
      const router = TestBed.inject(Router);
      await vi.waitFor(() => expect(router.url).toBe(root + '/details'));
      harness.detectChanges();
      expect(patchCase).toHaveBeenCalledTimes(changed ? 1 : 0);
      if (changed)
        expect(patchCase).toHaveBeenCalledWith(
          RESPONDENT_ACCOUNT_HEADER_MOCK,
          { case_type: 'REMO Out' },
          RESPONDENT_ACCOUNT_ETAG,
        );
      const confirmed = () => harness.routeNativeElement?.textContent?.includes('Case type updated.');
      expect(confirmed()).toBe(changed);
      expect(window.dispatchEvent(new Event('beforeunload', { cancelable: true }))).toBe(true);
      await harness.navigateByUrl(root + '/details#authority');
      expect(confirmed()).toBe(false);
      await harness.navigateByUrl(root + '/details');
      expect(confirmed()).toBe(false);
    },
  );

  it('replaces the editor when the account changes and ignores same-account fragments', async () => {
    flags.set({ [key]: true });
    const path = root + '/case-type/change';
    const harness = await RouterTestingHarness.create(path);
    await harness.navigateByUrl(path + '#section');
    expect(getHeader).toHaveBeenCalledTimes(1);
    expect(harness.routeNativeElement?.querySelector<HTMLInputElement>('input:checked')?.value).toBe('REMO In');
    getHeader.mockReturnValueOnce(
      of({
        body: {
          ...RESPONDENT_ACCOUNT_HEADER_MOCK,
          respondentAccountId: 17,
          accountNumber: 'RM17',
          caseType: 'REMO Out',
        },
        etag: '"17"',
      }),
    );
    await harness.navigateByUrl('/cases/account/respondent/17/case-type/change');
    await harness.fixture.whenStable();
    harness.detectChanges();
    const page = harness.routeNativeElement!;
    expect(page.querySelector('input:checked')?.getAttribute('value')).toBe('REMO Out');
    expect(page.querySelector('.govuk-caption-l')?.textContent).toContain('RM17');
    expect(page.querySelector('#cancel-case-type')?.getAttribute('href')).toBe('/cases/account/respondent/17/details');
    expect(getHeader).toHaveBeenCalledTimes(2);
    expect(getSummary).not.toHaveBeenCalled();
  });

  it('uses the bare details URL on initial navigation with an existing browser history state', async () => {
    flags.set({ [key]: true });
    const actionUrl = root + '/note/add/permission-denied';
    TestBed.inject(Location).replaceState(actionUrl, '', { returnTab: 'authority' });
    const harness = await RouterTestingHarness.create();
    const router = TestBed.inject(Router);
    router.initialNavigation();
    await vi.waitFor(() => expect(router.url).toBe(actionUrl));
    harness.detectChanges();

    const cancel = harness.routeNativeElement?.querySelector('#respondent-account-placeholder-cancel');
    expect(cancel?.getAttribute('href')).toBe(root + '/details');
    expect(harness.routeNativeElement?.querySelector('h1')?.textContent).toBe('You do not have permission for this');
    expectNoAccountReads();
  });

  it('prepares a Respondent note from one Header with the formatted name', async () => {
    flags.set({ [key]: true });
    const harness = await RouterTestingHarness.create(root + '/note/add');
    const route = harness
      .routeDebugElement!.query(By.directive(CasesAccountNoteAddComponent))
      .injector.get(ActivatedRoute);
    const load: AccountEditorRouteLoad<AccountNoteHeader, AccountNoteAddEntry> = route.snapshot.data['accountNoteAdd'];
    expect(await firstValueFrom(load.reads(false))).toEqual({
      status: 'ready',
      entry: {
        accountId: 11748,
        recordType: 'respondent account',
        businessUnitId: 44,
        etag: RESPONDENT_ACCOUNT_ETAG,
        accountNumber: RESPONDENT_ACCOUNT_HEADER_MOCK.accountNumber,
        displayName: 'Ms Alex TEST',
        returnTab: undefined,
      },
    });
    expect(getHeader.mock.calls).toEqual([[11748]]);
    expect(getSummary).not.toHaveBeenCalled();
  });

  it('checks only the current editor once per unload, including after an edit is cleared or discarded', async () => {
    flags.set({ [key]: true });
    const harness = await RouterTestingHarness.create(root + '/note/add');
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
    function expectUnloadWarning(dirty: boolean) {
      const event = new Event('beforeunload', { cancelable: true });
      const prevent = vi.spyOn(event, 'preventDefault');
      window.dispatchEvent(event);
      expect(event.defaultPrevented).toBe(dirty);
      expect(prevent).toHaveBeenCalledTimes(dirty ? 1 : 0);
    }
    try {
      const note = harness.routeNativeElement!.querySelector('textarea')!;
      expectUnloadWarning(false);
      note.value = ' ';
      note.dispatchEvent(new Event('input'));
      expectUnloadWarning(true);
      note.value = '';
      note.dispatchEvent(new Event('input'));
      expectUnloadWarning(false);
      expect(confirm).not.toHaveBeenCalled();

      await harness.navigateByUrl(root + '/case-type/change');
      expectUnloadWarning(false);
      harness.routeNativeElement!.querySelector<HTMLInputElement>('#caseType-1')!.click();
      expectUnloadWarning(true);
      expect(confirm).not.toHaveBeenCalled();
      await harness.navigateByUrl(root + '/details');
      expect(confirm).toHaveBeenCalledOnce();
      expectUnloadWarning(false);
      await harness.navigateByUrl('/access-denied');
      expectUnloadWarning(false);
    } finally {
      confirm.mockRestore();
    }
  });

  it('reads only the Header, preserves the field on fragments and resets on account reuse', async () => {
    flags.set({ [key]: true });
    const harness = await RouterTestingHarness.create(root + '/note/add');
    const field = harness.routeNativeElement!.querySelector('textarea')!;
    expect(field.value).toBe('');
    expect(document.title).toBe('OPAL - Add account note');
    await harness.navigateByUrl(root + '/note/add#field');
    expect(harness.routeNativeElement?.querySelector('textarea')).toBe(field);
    expect(getHeader).toHaveBeenCalledTimes(1);
    getHeader.mockReturnValueOnce(
      of({
        body: { ...RESPONDENT_ACCOUNT_HEADER_MOCK, respondentAccountId: 11749, accountNumber: 'UPDATED' },
        etag: '"9"',
      }),
    );
    await harness.navigateByUrl('/cases/account/respondent/11749/note/add');
    expect(harness.routeNativeElement?.querySelector('#cancel-note')?.getAttribute('href')).toBe(
      '/cases/account/respondent/11749/details',
    );
    expect(harness.routeNativeElement?.textContent).toContain('UPDATED');
    expect(harness.routeNativeElement?.querySelector('textarea')).not.toBe(field);
    expect(getHeader).toHaveBeenCalledTimes(2);
    expect(getSummary).not.toHaveBeenCalled();
    expect(getParty).not.toHaveBeenCalled();
  });

  it('opens the fresh comment under a fixed title regardless of stale action history', async () => {
    flags.set({ [key]: true });
    const harness = await RouterTestingHarness.create(root + '/details');
    getSummary.mockReturnValueOnce(
      of({
        body: { ...RESPONDENT_ACCOUNT_AT_A_GLANCE_MOCK, comment: '  Changed since entry  ' },
        etag: '"7"',
      }),
    );
    await TestBed.inject(Router).navigateByUrl(root + '/comment/change', {
      info: { returnTab: 'respondent', comment: 'add' },
    });
    harness.detectChanges();
    await harness.fixture.whenStable();
    const page = harness.routeNativeElement!;
    expect(page.querySelector('h1')?.textContent).toBe('Comment');
    expect(page.querySelector('textarea')?.value).toBe('Changed since entry');
    expect(page.querySelector('#cancel-comment')?.getAttribute('href')).toBe(root + '/details');
    expect(TestBed.inject(Title).getTitle()).toBe('OPAL - Add or change comment');
  });

  it.each([
    ['  Synthetic account comment. ', null],
    ['  Next\nline  ', 'Next\nline'],
    ['  ', ''],
  ] as const)('only confirms a changed comment for %j', async (text, expected) => {
    flags.set({ [key]: true });
    getSummary.mockReturnValueOnce(of({ body: RESPONDENT_ACCOUNT_AT_A_GLANCE_MOCK, etag: '"7"' }));
    const harness = await RouterTestingHarness.create(root + '/comment/change');
    const page = harness.routeNativeElement!;
    const field = page.querySelector('textarea')!;
    field.value = text;
    field.dispatchEvent(new Event('input'));
    expect(window.dispatchEvent(new Event('beforeunload', { cancelable: true }))).toBe(expected === null);
    page.querySelector<HTMLButtonElement>('#save-comment')!.click();
    await vi.waitFor(() => expect(TestBed.inject(Router).url).toBe(root + '/details'));
    harness.detectChanges();
    if (expected === null) expect(patchCase).not.toHaveBeenCalled();
    else
      expect(patchCase).toHaveBeenCalledExactlyOnceWith(
        RESPONDENT_ACCOUNT_HEADER_MOCK,
        { account_comment: expected },
        '"7"',
      );
    expect(harness.routeNativeElement?.textContent?.includes('Comment updated.')).toBe(expected !== null);
    await harness.navigateByUrl(root + '/details#authority');
    expect(harness.routeNativeElement?.textContent).not.toContain('Comment updated.');
  });

  it.each([true, false])(
    'cancels the pending comment read and resumes only on a rejected departure (leaves %s)',
    async (leaves) => {
      flags.set({ [key]: true });
      const pending = new Subject<{ body: typeof RESPONDENT_ACCOUNT_AT_A_GLANCE_MOCK; etag: string }>();
      getSummary.mockReturnValueOnce(pending);
      const harness = await RouterTestingHarness.create(root + '/comment/change');
      expect(harness.routeNativeElement?.textContent).toContain('Loading comment');
      const router = TestBed.inject(Router);
      expect(await router.navigateByUrl(leaves ? root + '/note/add' : '/blocked')).toBe(leaves);
      expect(pending.observed).toBe(false);
      harness.detectChanges();
      if (leaves) {
        expect(getSummary).toHaveBeenCalledTimes(1);
        expect(harness.routeNativeElement?.querySelector('h1')?.textContent).toBe('Add account note');
      } else {
        expect(getSummary).toHaveBeenCalledTimes(2);
        expect(harness.routeNativeElement?.querySelector('textarea')?.value).toBe(
          RESPONDENT_ACCOUNT_AT_A_GLANCE_MOCK.comment,
        );
      }
      expect(patchCase).not.toHaveBeenCalled();
    },
  );

  it('retains the draft if the user declines to leave after an in-flight save fails', async () => {
    flags.set({ [key]: true });
    const response = new Subject<HttpResponse<unknown>>();
    patchCase.mockReturnValueOnce(response);
    const harness = await RouterTestingHarness.create(root + '/comment/change');
    const page = harness.routeNativeElement!;
    const field = page.querySelector('textarea')!;
    field.value = 'Unsaved terms';
    field.dispatchEvent(new Event('input'));
    page.querySelector<HTMLButtonElement>('#save-comment')!.click();
    const confirm = vi.spyOn(globalThis, 'confirm').mockReturnValue(false);
    try {
      const router = TestBed.inject(Router);
      const checking = firstValueFrom(router.events.pipe(filter((event) => event instanceof GuardsCheckStart)));
      const departure = router.navigateByUrl(root + '/note/add');
      await checking;
      expect(confirm).not.toHaveBeenCalled();
      response.complete();
      expect(await departure).toBe(false);
      harness.detectChanges();
      expect(confirm).toHaveBeenCalledOnce();
      expect(router.url).toBe(root + '/comment/change');
      expect(page.querySelector('textarea')?.value).toBe('Unsaved terms');
      expect(page.querySelector('#comment-change-error')).not.toBeNull();
      expect(patchCase).toHaveBeenCalledOnce();
    } finally {
      confirm.mockRestore();
    }
  });

  it('drops the prior comment and updates the return links on account reuse', async () => {
    flags.set({ [key]: true });
    const harness = await RouterTestingHarness.create(root + '/comment/change');
    const next = '/cases/account/respondent/11749';
    const response = {
      body: { ...RESPONDENT_ACCOUNT_AT_A_GLANCE_MOCK, respondentAccountId: 11749, comment: 'Next account' },
      etag: '"9"',
    };
    const delayed = new Subject<typeof response>();
    getHeader.mockReturnValueOnce(
      of({ body: { ...RESPONDENT_ACCOUNT_HEADER_MOCK, respondentAccountId: 11749 }, etag: '"9"' }),
    );
    getSummary.mockReturnValueOnce(delayed);
    await harness.navigateByUrl(next + '/comment/change');
    expect(harness.routeNativeElement?.querySelector('textarea')).toBeNull();
    expect(harness.routeNativeElement?.textContent).toContain('Loading comment');
    delayed.next(response);
    delayed.complete();
    harness.detectChanges();
    expect(harness.routeNativeElement?.querySelector('textarea')?.value).toBe('Next account');
    expect(harness.routeNativeElement?.querySelector('#cancel-comment')?.getAttribute('href')).toBe(next + '/details');
    await harness.navigateByUrl(root + '/comment/change/permission-denied');
    await harness.navigateByUrl(next + '/comment/change/permission-denied');
    expect(
      harness.routeNativeElement?.querySelector('#respondent-account-placeholder-cancel')?.getAttribute('href'),
    ).toBe(next + '/details');
  });

  it.each(['invalid', '9007199254740992'])('uses the application Error route for an invalid ID %s', async (id) => {
    flags.set({ [key]: true });
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(`/cases/account/respondent/${id}/details`);
    expect(TestBed.inject(Router).url).toBe('/error/internal-server');
    expectNoAccountReads();
  });

  it('checks the release again when navigating from details to an action', async () => {
    flags.set({ [key]: true });
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(root + '/details');
    expect(TestBed.inject(Router).url).toBe(root + '/details');
    getHeader.mockClear();
    getSummary.mockClear();
    getParty.mockClear();

    flags.set({ [key]: false });
    await harness.navigateByUrl(root + '/note/add');
    expect(TestBed.inject(Router).url).toBe('/access-denied');
    expectNoAccountReads();
  });

  it('redirects an authenticated inactive user before account reads', async () => {
    flags.set({ [key]: true });
    userState.mockReturnValue(of({ status: 'created' }));
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(root + '/details');
    expect(TestBed.inject(Router).url).toBe('/account-created');
    expectNoAccountReads();
  });

  it('redirects an unauthenticated user to sign in before account reads when SSO is disabled', async () => {
    flags.set({ [key]: true });
    authenticated.mockReturnValue(of(false));
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(root + '/details', SignInPage);
    expect(TestBed.inject(Router).url).toBe('/sign-in');
    expect(TestBed.inject(OpalUserService).clearUserStateCache).toHaveBeenCalledOnce();
    expectNoAccountReads();
  });
  it.each(['', '#respondent'])('rechecks view permission when moving from %s into Authority', async (fragment) => {
    flags.set({ [key]: true });
    const harness = await RouterTestingHarness.create(root + '/details' + fragment);
    currentUser.set({ ...OPAL_USER_STATE_MOCK, business_unit_users: [] });
    await harness.navigateByUrl(root + '/details#authority');
    expect(TestBed.inject(Router).url).toBe('/error/permission-denied');
    expect(getAuthority).not.toHaveBeenCalled();
    expect(harness.routeNativeElement?.querySelector('app-cases-account-respondent-details-authority-tab')).toBeNull();
  });
  it('blocks direct Authority entry without Search and View Accounts', async () => {
    flags.set({ [key]: true });
    currentUser.set({ ...OPAL_USER_STATE_MOCK, business_unit_users: [] });
    await RouterTestingHarness.create(root + '/details#authority');
    expect(TestBed.inject(Router).url).toBe('/error/permission-denied');
    expect(getAuthority).not.toHaveBeenCalled();
    expect(getSummary).not.toHaveBeenCalled();
    expect(getParty).not.toHaveBeenCalled();
  });
  it.each(['authority/change', 'authority/change/permission-denied'])(
    'returns direct %s to the same Authority tab',
    async (child) => {
      flags.set({ [key]: true });
      const harness = await RouterTestingHarness.create(root + '/' + child);
      const page = harness.routeNativeElement!;
      expect(page.querySelector('h1')?.textContent).toContain(
        child.endsWith('permission-denied') ? 'You do not have permission for this' : 'Central authority details',
      );
      expect(page.querySelector('a')?.getAttribute('href')).toBe(root + '/details#authority');
      await harness.navigateByUrl(root + '/details#authority');
      expect(harness.routeNativeElement?.textContent).toContain('Central authority details');
    },
  );
});
