import { inject, Injector, runInInjectionContext } from '@angular/core';
import { CanActivateFn } from '@angular/router';
import { authenticatedAccountGuard } from '@hmcts/opal-frontend-common/guards/account';
import { firstValueFrom, isObservable } from 'rxjs';

/**
 * Completes authentication and account loading before invoking RM permission guards.
 * Angular subscribes to guards in the same array concurrently, so array order alone
 * cannot protect a permission guard that fetches user state. Capture the route injector
 * before awaiting so later guards retain their route-scoped providers.
 */
export function authenticatedRouteGuard(...guards: CanActivateFn[]): CanActivateFn {
  return async (route, state) => {
    const injector = inject(Injector);
    for (const guard of [authenticatedAccountGuard, ...guards]) {
      const result = runInInjectionContext(injector, () => guard(route, state));
      const outcome = await (isObservable(result) ? firstValueFrom(result) : result);
      if (outcome !== true) return outcome;
    }
    return true;
  };
}
