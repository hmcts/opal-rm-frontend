import { ChangeDetectionStrategy, ChangeDetectorRef, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  ActivatedRoute,
  NavigationCancel,
  NavigationCancellationCode,
  NavigationEnd,
  NavigationError,
  NavigationSkipped,
  NavigationStart,
  Router,
} from '@angular/router';
import { combineLatest, distinctUntilChanged, EMPTY, filter, map, startWith, switchMap, tap } from 'rxjs';
import { CustomDeferredLiveRegionAnnouncement } from '@hmcts/opal-frontend-common/components/custom/custom-deferred-live-region-announcement';
import { MojSubNavigationComponent } from '@hmcts/opal-frontend-common/components/moj/moj-sub-navigation';
import { AccountDetailsFreshnessComponent } from '../components/account-details-freshness/account-details-freshness.component';
import { AccountDetailsReadErrorComponent } from '../components/account-details-read-error/account-details-read-error.component';
import { AccountDetailsFocus } from '../utils/account-details-focus';
import { MajorCreditorAccountAtAGlanceComponent } from './components/major-creditor-account-at-a-glance/major-creditor-account-at-a-glance.component';
import { MajorCreditorAccountHeaderComponent } from './components/major-creditor-account-header/major-creditor-account-header.component';
import { MajorCreditorAccountDetailsStore } from './stores/major-creditor-account-details.store';
import type { MajorCreditorAccountLoad } from './routing/major-creditor-account-details.resolver';

@Component({
  selector: 'app-cases-account-major-creditor-details',
  imports: [
    CustomDeferredLiveRegionAnnouncement,
    MojSubNavigationComponent,
    MajorCreditorAccountAtAGlanceComponent,
    MajorCreditorAccountHeaderComponent,
    AccountDetailsFreshnessComponent,
    AccountDetailsReadErrorComponent,
  ],
  providers: [MajorCreditorAccountDetailsStore],
  templateUrl: './cases-account-major-creditor-details.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CasesAccountMajorCreditorDetailsComponent {
  private readonly focus: AccountDetailsFocus;
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly changeDetector = inject(ChangeDetectorRef);
  private readonly routeLoad = signal<MajorCreditorAccountLoad | null>(null);
  private readonly initialisedLoad = signal<MajorCreditorAccountLoad | null>(null);

  protected readonly state = inject(MajorCreditorAccountDetailsStore);
  protected readonly header = computed(() => this.state.header().data?.body);
  protected readonly summary = computed(() => this.state.summary().data?.body);
  protected readonly leaving = signal(false);
  protected readonly opening = computed(() => this.routeLoad() !== this.initialisedLoad());
  constructor() {
    this.focus = new AccountDetailsFocus(this.state, 'major-creditor');
    const accountLoad = this.route.data.pipe(
      map((data) => data['creditor'] as MajorCreditorAccountLoad),
      tap((load) => this.routeLoad.set(load)),
    );
    const navigating = this.router.events.pipe(
      filter(
        (event) =>
          event instanceof NavigationStart ||
          event instanceof NavigationEnd ||
          (event instanceof NavigationCancel &&
            event.code !== NavigationCancellationCode.Redirect &&
            event.code !== NavigationCancellationCode.SupersededByNewNavigation) ||
          event instanceof NavigationError ||
          event instanceof NavigationSkipped,
      ),
      map((event) => event instanceof NavigationStart),
      startWith(false),
      distinctUntilChanged(),
      tap((pending) => {
        this.leaving.set(pending);
        if (!pending) {
          this.focus.resume();
          return;
        }
        this.focus.suspend();
        this.state.cancelPendingReads();
        // The interceptor can start a redirect before the store receives the terminal error.
        this.changeDetector.detectChanges();
      }),
    );
    combineLatest([accountLoad, navigating])
      .pipe(
        switchMap(([load, pending]) =>
          pending || load === this.initialisedLoad() ? EMPTY : load.reads.pipe(map((account) => ({ load, account }))),
        ),
        takeUntilDestroyed(),
      )
      .subscribe(({ load, account }) => {
        this.state.initialise(account);
        this.initialisedLoad.set(load);
        this.focus.restoreHeading();
      });
  }

  protected refresh(): void {
    if (this.state.busy()) return;
    this.focus.track('refresh');
    this.state.refresh(true);
  }

  protected retry(kind: 'header' | 'summary'): void {
    this.focus.track(kind);
    this.state.retry(kind);
  }

  protected dismiss(): void {
    this.state.dismissConfirmation();
    this.focus.restoreHeading();
  }
}
