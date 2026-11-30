import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideLocationMocks } from '@angular/common/testing';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { AuthService } from '@hmcts/opal-frontend-common/services/auth-service';
import { OpalUserService } from '@hmcts/opal-frontend-common/services/opal-user-service';
import { OPAL_USER_STATE_MOCK } from '@hmcts/opal-frontend-common/services/opal-user-service/mocks';
import { GlobalStore } from '@hmcts/opal-frontend-common/stores/global';
import { of } from 'rxjs';
import { casesAccountDetailsRoutes } from '../cases-account-details/routing/cases-account-details.routes';
import {
  APPLICANT_ACCOUNT_AT_A_GLANCE_MOCK as summary,
  APPLICANT_ACCOUNT_HEADER_MOCK as header,
} from '../services/opal-maintenance-service/mocks/opal-maintenance-applicant-account.mock';

@Component({ selector: 'app-test-error', template: '<h1>Error</h1>' })
class ErrorPage {}

describe('Applicant account navigation and display', () => {
  const root = '/opal-maintenance-service/applicant-accounts/11749';
  const account = '/cases/account/applicant/11749/respondent/11748';
  const details = account + '/details';

  async function navigate(url: string, options: { enabled?: boolean; search?: boolean; unit?: number } = {}) {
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
        provideRouter([
          ...casesAccountDetailsRoutes,
          { path: 'access-denied', component: ErrorPage },
          { path: 'error/internal-server', component: ErrorPage },
          { path: 'error/permission-denied', component: ErrorPage },
        ]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: { checkAuthenticated: () => of(true) } },
        { provide: OpalUserService, useValue: { getLoggedInUserState: () => of(user) } },
      ],
    });
    const global = TestBed.inject(GlobalStore);
    global.setFeatureFlags({ 'release-1c-rm-account-details': options.enabled !== false });
    global.setUserState(user);
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(url);
    return { harness, http: TestBed.inject(HttpTestingController), router: TestBed.inject(Router) };
  }

  function respond(http: HttpTestingController, summaryVersion = '"v1"') {
    http.expectOne(root + '/header-summary?respondentAccountId=11748').flush(header, { headers: { ETag: '"v1"' } });
    http
      .expectOne(root + '/at-a-glance?respondentAccountId=11748')
      .flush(summary, { headers: { ETag: summaryVersion } });
    TestBed.tick();
  }

  it('renders live route content from the two mock HTTP responses', async () => {
    const { harness, http } = await navigate(details);
    respond(http);
    const page = harness.routeNativeElement!;
    expect(page.querySelector('h1')?.textContent).toContain('Synthetic EXAMPLE');
    expect(page.querySelector('#applicant-account-payout')?.textContent).toContain('£0.00');
    expect(page.querySelector('a[href="/cases/account/respondent/11748/details"]')?.textContent).toContain('RM0011748');
    expect(page.textContent).toContain('29 February 2000');
    http.verify();
  });

  it.each([
    [details, { enabled: false }, '/access-denied'],
    [details, { search: false }, '/error/permission-denied'],
    [details.replace('11749', 'invalid'), {}, '/error/internal-server'],
    [details.replace('11748', 'invalid'), {}, '/error/internal-server'],
  ] as const)('does not issue an Applicant read for rejected entry %s', async (url, options, expected) => {
    const { http, router } = await navigate(url, options);
    expect(router.url).toBe(expected);
    http.verify();
  });

  it('shows the note permission decision against the returned owning unit', async () => {
    const { harness, http } = await navigate(account + '/note/add', {
      unit: 45,
    });
    http.expectOne(root + '/header-summary?respondentAccountId=11748').flush(header);
    TestBed.tick();
    const page = harness.routeNativeElement!;
    expect(page.querySelector('h1')?.textContent).toContain('You do not have permission');
    expect(page.querySelector('a')?.textContent).toContain('Go back');
    expect(page.querySelector('a')?.getAttribute('href')).toBe(details);
    http.verify();
  });

  it('reloads both reads and dismisses a matching refresh confirmation', async () => {
    const { harness, http } = await navigate(details);
    respond(http, '"v2"');
    const page = harness.routeNativeElement!;
    page.querySelector<HTMLButtonElement>('#applicant-account-refresh')!.click();
    respond(http);
    const confirmation = page.querySelector('#applicant-account-freshness-confirmation');
    expect(confirmation?.textContent).toContain('Information is up to date');
    confirmation?.querySelector('button')?.click();
    TestBed.tick();
    expect(page.querySelector('#applicant-account-freshness-confirmation')).toBeNull();
    expect(page.querySelector('#applicant-account-freshness-warning')).toBeNull();
    http.verify();
  });
});
