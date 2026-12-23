import { HttpErrorResponse } from '@angular/common/http';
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
  catchError,
  of,
  combineLatest,
  distinctUntilChanged,
  EMPTY,
  filter,
  map,
  startWith,
  switchMap,
  tap,
} from 'rxjs';
import {
  GENERIC_HTTP_ERROR_MESSAGE,
  GENERIC_HTTP_ERROR_TITLE,
} from '@hmcts/opal-frontend-common/interceptors/http-error/constants';
import { GlobalStore } from '@hmcts/opal-frontend-common/stores/global';
import { GLOBAL_ERROR_STATE } from '@hmcts/opal-frontend-common/stores/global/constants';
import { AccountDetailsReadService, type ResolvedAccountDetails } from '../services/account-details-read.service';
import type { AccountDetailsRead } from '../../../services/opal-maintenance-service/interfaces/opal-maintenance-account-read.interface';

export interface AccountDetailsRouteLoad<T> {
  accountId: number;
  reads(atAGlance: boolean): Observable<T>;
}

/** Resolve Header before entry and read only the tab selected by the mounted page. */
export function resolveAccountDetails<Header, Summary>(
  accountId: number,
  headerRead: Observable<AccountDetailsRead<Header>>,
  summaryRead: () => Observable<AccountDetailsRead<Summary>>,
): Observable<AccountDetailsRouteLoad<ResolvedAccountDetails<Header, Summary>>> {
  const accountReads = inject(AccountDetailsReadService);
  const global = inject(GlobalStore);
  return headerRead.pipe(
    catchError((error: unknown) => {
      if (!(error instanceof HttpErrorResponse)) {
        global.setBannerError({
          ...GLOBAL_ERROR_STATE,
          error: true,
          title: GENERIC_HTTP_ERROR_TITLE,
          message: GENERIC_HTTP_ERROR_MESSAGE,
        });
      }
      return EMPTY;
    }),
    map((header) => {
      const account = { accountId, header };
      return {
        accountId,
        reads: (atAGlance: boolean) =>
          atAGlance
            ? accountReads.read(summaryRead).pipe(
                filter((result) => result.status !== 'unavailable'),
                map((summary) => ({ ...account, summary })),
              )
            : of(account),
      };
    }),
  );
}

/** Keeps route entry and cancellation scoped to the mounted account page. */
export class AccountDetailsRouteReads {
  private readonly router = inject(Router);
  private readonly changeDetector = inject(ChangeDetectorRef);
  readonly leaving = signal(false);
  readonly opening = signal(false);

  connectEditor<T>(
    loads: Observable<AccountDetailsRouteLoad<T>>,
    page: { begin(accountId: number): void; initialise(result: T): void },
  ): void {
    this.connect(
      loads.pipe(
        distinctUntilChanged(),
        tap((load) => page.begin(load.accountId)),
      ),
      {
        atAGlance: () => false,
        cancel: () => undefined,
        selectTab: () => undefined,
        initialise: (result) => page.initialise(result),
      },
    );
  }

  connect<T>(
    loads: Observable<AccountDetailsRouteLoad<T>>,
    page: {
      atAGlance(): boolean;
      cancel(): void;
      selectTab(atAGlance: boolean): void;
      initialise(account: T): void;
    },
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
          page.cancel();
          this.changeDetector.detectChanges();
        } else if (!this.opening()) {
          page.selectTab(page.atAGlance());
        }
      }),
      map((event) => event instanceof NavigationStart),
      startWith(false),
      distinctUntilChanged(),
    );
    combineLatest([accountLoad, navigating])
      .pipe(
        switchMap(([load, pending]) =>
          pending || load === settledLoad
            ? EMPTY
            : load.reads(page.atAGlance()).pipe(map((account) => ({ load, account }))),
        ),
        takeUntilDestroyed(),
      )
      .subscribe(({ load, account }) => {
        settledLoad = load;
        this.opening.set(false);
        page.initialise(account);
      });
  }
}
