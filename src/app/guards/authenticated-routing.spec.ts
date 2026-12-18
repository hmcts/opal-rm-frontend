import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  CanActivateFn,
  provideRouter,
  RedirectCommand,
  Router,
  RouterOutlet,
  RouterStateSnapshot,
} from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { GlobalStore } from '@hmcts/opal-frontend-common/stores/global';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { routing } from '../pages/routing/pages.routes';
import { firstValueFrom, Observable } from 'rxjs';

@Component({ selector: 'app-guard-test-outlet', imports: [RouterOutlet], template: '<router-outlet />' })
class TestOutletComponent {}
@Component({ selector: 'app-guard-test-page', template: '<p>Destination</p>' })
class TestPageComponent {}

const profile = {
  user_id: 1,
  username: 'synthetic',
  name: 'Synthetic account',
  status: 'ACTIVE',
  version: 1,
  domains: {
    rm: {
      business_unit_users: [
        {
          business_unit_id: 44,
          business_unit_user_id: 'SYNTHETIC',
          permissions: [{ permission_id: 21, permission_name: 'Create draft casefiles' }],
        },
      ],
    },
  },
};

describe('RM nested authentication requests', () => {
  let http: HttpTestingController;
  let harness: RouterTestingHarness;
  beforeEach(async () => {
    const guards = routing.find((route) => route.path === 'cases/draft/create-and-manage')!.canActivateChild;
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([
          {
            path: 'protected',
            component: TestOutletComponent,
            canActivateChild: guards,
            children: [
              {
                path: 'nested',
                component: TestOutletComponent,
                canActivateChild: guards,
                children: [
                  { path: 'one', component: TestPageComponent },
                  { path: 'two', component: TestPageComponent },
                ],
              },
            ],
          },
          ...['sign-in', 'error/internal-server', 'access-denied', 'account-created', 'public'].map((path) => ({
            path,
            component: TestPageComponent,
          })),
        ]),
      ],
    });
    const store = TestBed.inject(GlobalStore);
    store.setSsoEnabled(false);
    store.setUserStateDomain('rm');
    store.setUserStateCacheExpirationMilliseconds(60000);
    store.setFeatureFlags({ 'release-1c-rm-create-case-files': true });
    http = TestBed.inject(HttpTestingController);
    harness = await RouterTestingHarness.create();
  });
  afterEach(() => {
    http.verify();
    vi.restoreAllMocks();
  });
  /** Waits until Angular subscribes to a single HTTP request, also detecting duplicate requests. */
  async function pending(url: string): Promise<TestRequest> {
    let request!: TestRequest;
    await vi.waitFor(() => {
      request = http.expectOne(url);
    });
    return request;
  }
  it.each([200, 401])('does not fetch user state when authentication is unauthenticated (%s)', async (status) => {
    const navigation = harness.navigateByUrl('/protected/nested/one');
    const auth = await pending('/sso/authenticated');
    http.expectNone('/api/user-state');
    auth.flush(false, { status, statusText: status === 200 ? 'OK' : 'Unauthorized' });
    await navigation;
    expect(TestBed.inject(GlobalStore).userState().user_id).toBeUndefined();
    http.expectNone('/api/user-state');
  });
  it('shares the underlying authentication request across nested guards, rechecks later and waits after cache expiry', async () => {
    const first = harness.navigateByUrl('/protected/nested/one');
    (await pending('/sso/authenticated')).flush(true);
    (await pending('/api/user-state')).flush(profile);
    await first;
    expect(TestBed.inject(Router).url).toBe('/protected/nested/one');
    const second = harness.navigateByUrl('/protected/nested/two');
    const auth = await pending('/sso/authenticated');
    http.expectNone('/api/user-state');
    auth.flush(true);
    await second;
    expect(TestBed.inject(Router).url).toBe('/protected/nested/two');
    http.expectNone('/api/user-state');
    const later = Date.now() + 61000;
    vi.spyOn(Date, 'now').mockReturnValue(later);
    const third = harness.navigateByUrl('/protected/nested/one');
    const nextAuth = await pending('/sso/authenticated');
    http.expectNone('/api/user-state');
    nextAuth.flush(true);
    (await pending('/api/user-state')).flush(profile);
    await third;
    expect(TestBed.inject(Router).url).toBe('/protected/nested/one');
  });
  it('denies a signed-in user without the RM permission', async () => {
    const navigation = harness.navigateByUrl('/protected/nested/one');
    (await pending('/sso/authenticated')).flush(true);
    (await pending('/api/user-state')).flush({ ...profile, domains: { rm: { business_unit_users: [] } } });
    await navigation;
    expect(TestBed.inject(Router).url).toBe('/access-denied');
    expect(harness.routeNativeElement?.textContent).toContain('Destination');
    expect(TestBed.inject(GlobalStore).userState().business_unit_users).toEqual([]);
  });
  it('cancels a pending authentication request and makes a fresh request after cancellation', async () => {
    const navigation = harness.navigateByUrl('/protected/nested/one');
    const auth = await pending('/sso/authenticated');
    await harness.navigateByUrl('/public');
    await navigation;
    expect(auth.cancelled).toBe(true);
    http.expectNone('/api/user-state');
    const retry = harness.navigateByUrl('/protected/nested/two');
    (await pending('/sso/authenticated')).flush(false);
    await retry;
  });
});

/** Collects page, checker and account-details authentication boundaries. */
function protectedGuards(): CanActivateFn[] {
  const checker = routing.find((route) => route.path === 'cases/draft/check-and-validate')!;
  const accounts = routing.find((route) => route.path === 'cases/account')!;
  return [...routing, ...(checker.children ?? []), ...(accounts.children ?? [])].flatMap((route) => [
    ...(route.canActivate ?? []),
    ...(route.canActivateChild ?? []),
  ]) as CanActivateFn[];
}

describe('configured RM authentication boundaries', () => {
  it.each(protectedGuards().map((guard, index) => ({ guard, index })))(
    'blocks user-state lookups at boundary $index before authentication',
    async ({ guard }) => {
      TestBed.configureTestingModule({
        providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
      });
      TestBed.inject(GlobalStore).setSsoEnabled(false);
      const http = TestBed.inject(HttpTestingController);
      const result = firstValueFrom(
        TestBed.runInInjectionContext(() =>
          guard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot),
        ) as Observable<unknown>,
      );
      http.expectNone('/api/user-state');
      http.expectOne('/sso/authenticated').flush(false);
      await expect(result).resolves.toBeInstanceOf(RedirectCommand);
      http.expectNone('/api/user-state');
      http.verify();
    },
  );
});
