import { PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, provideRouter, Router } from '@angular/router';
import { GlobalStore } from '@hmcts/opal-frontend-common/stores/global';
import { creditorAccountGuard } from './creditor-account.guard';
import { RELEASE_1C_RM_ACCOUNT_DETAILS_FEATURE_FLAG } from '../../../constants/release-1c-rm-account-details-feature-flag.constant';

describe('published creditor route during server rendering', () => {
  it.each([
    [undefined, false],
    [false, '/access-denied'],
    [true, '/error/internal-server'],
  ] as const)('resolves server flag %s before validating the route ID', async (enabled, expected) => {
    TestBed.configureTestingModule({ providers: [provideRouter([]), { provide: PLATFORM_ID, useValue: 'server' }] });
    TestBed.inject(GlobalStore).setFeatureFlags(
      enabled === undefined ? {} : { [RELEASE_1C_RM_ACCOUNT_DETAILS_FEATURE_FLAG]: enabled },
    );
    const route = new ActivatedRouteSnapshot();
    route.params = { creditorAccountId: 'invalid' };
    const router = TestBed.inject(Router);
    const decision = await TestBed.runInInjectionContext(() =>
      creditorAccountGuard(route, router.routerState.snapshot),
    );
    expect(typeof decision === 'boolean' ? decision : decision.toString()).toBe(expected);
  });
});
