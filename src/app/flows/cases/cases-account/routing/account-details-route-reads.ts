import { ChangeDetectorRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  isActive,
  Router,
  NavigationStart,
  NavigationEnd,
  NavigationError,
  NavigationSkipped,
  NavigationCancel,
  NavigationCancellationCode,
} from '@angular/router';
import {
  type Observable,
  combineLatest,
  distinctUntilChanged,
  EMPTY,
  filter,
  map,
  startWith,
  switchMap,
  tap,
} from 'rxjs';

export interface AccountDetailsRouteLoad<T> {
  accountId: number;
  reads: Observable<T>;
}

/** Keeps route entry and cancellation scoped to the mounted account page. */
export class AccountDetailsRouteReads {
  private readonly router = inject(Router);
  private readonly changeDetector = inject(ChangeDetectorRef);
  readonly leaving = signal(false);
  readonly opening = signal(false);

  connect<T>(
    loads: Observable<AccountDetailsRouteLoad<T>>,
    cancel: () => void,
    initialise: (account: T) => void,
    resume?: () => void,
  ): void {
    let settledLoad: AccountDetailsRouteLoad<T> | undefined;
    const accountLoad = loads.pipe(tap((load) => this.opening.set(load !== settledLoad)));
    const navigating = this.router.events.pipe(
      filter(
        (event) =>
          event instanceof NavigationStart ||
          event instanceof NavigationEnd ||
          event instanceof NavigationError ||
          event instanceof NavigationSkipped ||
          (event instanceof NavigationCancel &&
            event.code !== NavigationCancellationCode.Redirect &&
            event.code !== NavigationCancellationCode.SupersededByNewNavigation),
      ),
      tap((event) => {
        const starting = event instanceof NavigationStart;
        // Fragment changes select a tab in this page. Keep its focused link mounted.
        this.leaving.set(
          starting &&
            !isActive(event.url, this.router, {
              paths: 'exact',
              queryParams: 'exact',
              matrixParams: 'exact',
              fragment: 'ignored',
            })(),
        );
        if (starting) {
          cancel();
          this.changeDetector.detectChanges();
        } else {
          resume?.();
        }
      }),
      map((event) => event instanceof NavigationStart),
      startWith(false),
      distinctUntilChanged(),
    );
    combineLatest([accountLoad, navigating])
      .pipe(
        switchMap(([load, pending]) =>
          pending || load === settledLoad ? EMPTY : load.reads.pipe(map((account) => ({ load, account }))),
        ),
        takeUntilDestroyed(),
      )
      .subscribe(({ load, account }) => {
        settledLoad = load;
        this.opening.set(false);
        initialise(account);
      });
  }
}
