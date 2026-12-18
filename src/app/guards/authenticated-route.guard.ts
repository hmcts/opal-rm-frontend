import { inject, Injector, runInInjectionContext } from '@angular/core';
import { ActivatedRouteSnapshot, CanActivateFn, GuardResult, RouterStateSnapshot } from '@angular/router';
import { authenticatedAccountGuard } from '@hmcts/opal-frontend-common/guards/account';
import { concatMap, defer, from, isObservable, Observable, of, take } from 'rxjs';

/** Defers a guard in its route injector and observes its first result until the router unsubscribes. */
function observeGuard(
  guard: CanActivateFn,
  injector: Injector,
  route: ActivatedRouteSnapshot,
  state: RouterStateSnapshot,
): Observable<GuardResult> {
  return defer(() => {
    const result = runInInjectionContext(injector, () => guard(route, state));
    return isObservable(result) ? result : from(Promise.resolve(result));
  }).pipe(take(1));
}

/**
 * Completes authentication and account loading before invoking RM permission guards.
 * Angular subscribes to guards in the same array concurrently, so array order alone
 * cannot protect a permission guard that fetches user state. Keep subscriptions owned
 * by the router so cancellation stops observable guards and prevents later guards running.
 * Capture the route injector so asynchronous guards retain route-scoped providers.
 */
export function authenticatedRouteGuard(...guards: CanActivateFn[]): CanActivateFn {
  return (route, state) => {
    const injector = inject(Injector);
    return [authenticatedAccountGuard, ...guards].reduce<Observable<GuardResult>>(
      (sequence, guard) =>
        sequence.pipe(
          concatMap((previous) => {
            if (previous !== true) return of(previous);
            return observeGuard(guard, injector, route, state);
          }),
        ),
      of(true),
    );
  };
}
