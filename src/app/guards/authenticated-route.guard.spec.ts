import { inject, InjectionToken } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  CanActivateFn,
  RedirectCommand,
  Router,
  RouterStateSnapshot,
  provideRouter,
} from '@angular/router';
import { AuthService } from '@hmcts/opal-frontend-common/services/auth-service';
import { OpalUserService } from '@hmcts/opal-frontend-common/services/opal-user-service';
import { GlobalStore } from '@hmcts/opal-frontend-common/stores/global';
import { firstValueFrom, Observable, Subject, of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { authenticatedRouteGuard } from './authenticated-route.guard';

const route = {} as ActivatedRouteSnapshot;
const state = {} as RouterStateSnapshot;

describe('authenticated RM guard sequence', () => {
  let authentication: Subject<boolean>;
  let userState: Subject<{ status: string }>;
  const clear = vi.fn();
  beforeEach(() => {
    authentication = new Subject();
    userState = new Subject();
    clear.mockReset();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { checkAuthenticated: () => authentication, logout: () => of('') } },
        {
          provide: OpalUserService,
          useValue: { getLoggedInUserState: vi.fn(() => userState), clearUserStateCache: clear },
        },
      ],
    });
    TestBed.inject(GlobalStore).setSsoEnabled(false);
  });

  /** Invokes a composed route guard in Angular's injection context. */
  function run(...guards: CanActivateFn[]) {
    return firstValueFrom(
      TestBed.runInInjectionContext(() => authenticatedRouteGuard(...guards)(route, state)) as Observable<unknown>,
    );
  }

  it('waits for authentication and account loading before invoking permission guards', async () => {
    const permission = vi.fn(() => true);
    const result = run(permission);
    expect(TestBed.inject(OpalUserService).getLoggedInUserState).not.toHaveBeenCalled();
    authentication.next(true);
    await Promise.resolve();
    expect(permission).not.toHaveBeenCalled();
    userState.next({ status: 'active' });
    await expect(result).resolves.toBe(true);
    expect(permission).toHaveBeenCalledOnce();
  });

  it.each(['false', '401', '503'] as const)(
    'does not load user state or permissions for authentication %s',
    async (outcome) => {
      const permission = vi.fn(() => true);
      const result = run(permission);
      if (outcome === 'false') authentication.next(false);
      else authentication.error({ status: Number(outcome) });
      const redirect = await result;
      expect(redirect).toBeTruthy();
      expect(TestBed.inject(OpalUserService).getLoggedInUserState).not.toHaveBeenCalled();
      expect(permission).not.toHaveBeenCalled();
      if (outcome === '503')
        expect(TestBed.inject(Router).serializeUrl(redirect as never)).toBe('/error/internal-server');
      else expect(redirect).toBeInstanceOf(RedirectCommand);
    },
  );

  it('stops at a denied asynchronous feature flag before permission requests', async () => {
    const permission = vi.fn(() => true);
    const result = run(() => Promise.resolve(false), permission);
    authentication.next(true);
    userState.next({ status: 'active' });
    await expect(result).resolves.toBe(false);
    expect(permission).not.toHaveBeenCalled();
  });

  it('runs observable and promise guards in the original route injector', async () => {
    const token = new InjectionToken<string>('route-scope');
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: token, useValue: 'scope' },
        { provide: AuthService, useValue: { checkAuthenticated: () => of(true) } },
        { provide: OpalUserService, useValue: { getLoggedInUserState: () => of({ status: 'active' }) } },
      ],
    });
    const seen: string[] = [];
    await expect(
      run(
        () => {
          seen.push(inject(token));
          return of(true);
        },
        () => {
          seen.push(inject(token));
          return Promise.resolve(true);
        },
      ),
    ).resolves.toBe(true);
    expect(seen).toEqual(['scope', 'scope']);
  });

  it('propagates permission guard errors without running later guards', async () => {
    const permission = vi.fn(() => true);
    const result = run(() => throwError(() => new Error('permission unavailable')), permission);
    authentication.next(true);
    userState.next({ status: 'active' });
    await expect(result).rejects.toThrow('permission unavailable');
    expect(permission).not.toHaveBeenCalled();
  });

  it.each(['urlTree', 'redirectCommand'])('preserves a permission %s and stops the sequence', async (kind) => {
    const tree = TestBed.inject(Router).createUrlTree(['/access-denied']);
    const redirect = kind === 'urlTree' ? tree : new RedirectCommand(tree);
    const later = vi.fn(() => true);
    const result = run(() => of(redirect), later);
    authentication.next(true);
    userState.next({ status: 'active' });
    await expect(result).resolves.toBe(redirect);
    expect(later).not.toHaveBeenCalled();
  });
  it('uses only the first result from each observable guard', async () => {
    const later = vi.fn(() => true);
    const result = run(() => of(true, false), later);
    authentication.next(true);
    userState.next({ status: 'active' });
    await expect(result).resolves.toBe(true);
    expect(later).toHaveBeenCalledOnce();
  });
});
