import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { REDIRECT_TO_SSO_LOGOUT } from '@hmcts/opal-frontend-common/guards/auth';
import { GlobalStore } from '@hmcts/opal-frontend-common/stores/global';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { authenticatedRouteGuard } from './authenticated-route.guard';

@Component({ selector: 'app-cancellation-test-page', template: '<p>Page</p>' })
class Page {}

const profile = {
  user_id: 1,
  username: 'synthetic',
  name: 'Synthetic account',
  status: 'ACTIVE',
  version: 1,
  domains: { rm: { business_unit_users: [] } },
};

describe('authenticated route cancellation', () => {
  const logout = vi.fn();
  const permission = vi.fn(() => true);
  const feature = vi.fn<() => Promise<boolean>>();
  let http: HttpTestingController;
  let harness: RouterTestingHarness;
  beforeEach(async () => {
    logout.mockReset();
    permission.mockClear();
    feature.mockReset().mockResolvedValue(true);
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: REDIRECT_TO_SSO_LOGOUT, useValue: logout },
        provideRouter([
          { path: 'protected', component: Page, canActivate: [authenticatedRouteGuard(feature, permission)] },
          { path: 'public', component: Page },
        ]),
      ],
    });
    const store = TestBed.inject(GlobalStore);
    store.setSsoEnabled(true);
    store.setUserStateDomain('rm');
    http = TestBed.inject(HttpTestingController);
    harness = await RouterTestingHarness.create();
  });
  afterEach(() => http.verify());
  /** Waits for Angular to subscribe to a single HTTP request. */
  async function pending(url: string): Promise<TestRequest> {
    let request!: TestRequest;
    await vi.waitFor(() => {
      request = http.expectOne(url);
    });
    return request;
  }
  it.each([200, 401])('ignores a late user-state response (%s) after navigation is cancelled', async (status) => {
    const navigation = harness.navigateByUrl('/protected');
    (await pending('/sso/authenticated')).flush(true);
    const userState = await pending('/api/user-state');
    await harness.navigateByUrl('/public');
    await navigation;
    // The shared user-state service can finish its cache request, but this cancelled guard must be unsubscribed.
    userState.flush(status === 200 ? profile : null, { status, statusText: status === 200 ? 'OK' : 'Unauthorized' });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(TestBed.inject(Router).url).toBe('/public');
    expect(logout).not.toHaveBeenCalled();
    expect(feature).not.toHaveBeenCalled();
    expect(permission).not.toHaveBeenCalled();
  });
  it('does not start later guards when an already-running promise resolves after cancellation', async () => {
    let finish!: (value: boolean) => void;
    feature.mockImplementation(
      () =>
        new Promise<boolean>((resolve) => {
          finish = resolve;
        }),
    );
    const navigation = harness.navigateByUrl('/protected');
    (await pending('/sso/authenticated')).flush(true);
    (await pending('/api/user-state')).flush(profile);
    await vi.waitFor(() => expect(feature).toHaveBeenCalledOnce());
    await harness.navigateByUrl('/public');
    await navigation;
    finish(true);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(TestBed.inject(Router).url).toBe('/public');
    expect(permission).not.toHaveBeenCalled();
  });
});
