import { map } from 'rxjs';
import { AccountDetailsRouteReads } from '../routing/account-details-route-reads';
import {
  afterNextRender,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  computed,
  inject,
  Injector,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { watchState } from '@ngrx/signals';
import { CustomDeferredLiveRegionAnnouncement } from '@hmcts/opal-frontend-common/components/custom/custom-deferred-live-region-announcement';
import { MojSubNavigationComponent } from '@hmcts/opal-frontend-common/components/moj/moj-sub-navigation';
import { PermissionsService } from '@hmcts/opal-frontend-common/services/permissions-service';
import { GlobalStore } from '@hmcts/opal-frontend-common/stores/global';
import { AccountDetailsFreshnessComponent } from '../components/account-details-freshness/account-details-freshness.component';
import { AccountDetailsReadErrorComponent } from '../components/account-details-read-error/account-details-read-error.component';
import { MINOR_CREDITOR_ACCOUNT_ROUTE } from '../routing/cases-account-details-root.constant';
import { getAccountNoteAccess } from '../utils/account-details-access';
import { AccountDetailsFocus } from '../utils/account-details-focus';
import { AccountDetailsReadService } from '../services/account-details-read.service';
import { MinorCreditorAccountAtAGlanceComponent } from './components/minor-creditor-account-at-a-glance/minor-creditor-account-at-a-glance.component';
import { MinorCreditorAccountHeaderComponent } from './components/minor-creditor-account-header/minor-creditor-account-header.component';
import { MinorCreditorAccountDetailsStore } from './stores/minor-creditor-account-details.store';
import type { MinorCreditorAccountLoad } from './routing/minor-creditor-account-details.resolver';
import { minorCreditorRouteId } from './routing/minor-creditor-route-context';

@Component({
  selector: 'app-cases-account-minor-creditor-details',
  imports: [
    RouterLink,
    CustomDeferredLiveRegionAnnouncement,
    MojSubNavigationComponent,
    MinorCreditorAccountAtAGlanceComponent,
    MinorCreditorAccountHeaderComponent,
    AccountDetailsFreshnessComponent,
    AccountDetailsReadErrorComponent,
  ],
  providers: [MinorCreditorAccountDetailsStore, AccountDetailsReadService],
  templateUrl: './cases-account-minor-creditor-details.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CasesAccountMinorCreditorDetailsComponent {
  private readonly focus: AccountDetailsFocus;
  private readonly route = inject(ActivatedRoute);
  private readonly navigation = inject(Router).currentNavigation();
  private readonly global = inject(GlobalStore);
  private readonly permissions = inject(PermissionsService);
  private readonly injector = inject(Injector);
  private readonly changeDetector = inject(ChangeDetectorRef);
  private readonly fragment = toSignal(this.route.fragment, { initialValue: this.route.snapshot.fragment });

  protected readonly state = inject(MinorCreditorAccountDetailsStore);
  protected readonly routeReads = new AccountDetailsRouteReads();
  protected readonly loading = computed(
    () => !this.routeReads.leaving() && (this.routeReads.opening() || this.state.busy()),
  );
  protected readonly note = this.route.snapshot.data['note'] === true;
  protected readonly creditorTab = computed(() => this.fragment() === 'creditor');
  protected readonly returnTab =
    ((this.navigation?.extras.info as { returnTab?: unknown } | undefined)?.returnTab ??
      this.navigation?.extras.state?.['returnTab']) === 'creditor'
      ? 'creditor'
      : undefined;
  protected readonly header = computed(() => this.state.header().data?.body);
  protected readonly summary = computed(() => this.state.summary().data?.body);
  protected readonly minorCreditorRoute = MINOR_CREDITOR_ACCOUNT_ROUTE;
  protected readonly actions = computed(() =>
    getAccountNoteAccess(this.permissions, this.global.userState(), this.header()?.businessUnitId),
  );

  protected readonly noteDenialMessage = 'You do not have permission for this';
  protected readonly noteDenied = computed(() => this.header() !== undefined && this.actions() !== 'allowed');

  constructor() {
    this.focus = new AccountDetailsFocus(
      this.state,
      () => this.routeReads.leaving() || this.routeReads.opening(),
      'minor-creditor',
    );
    if (this.note) {
      this.route.paramMap.pipe(takeUntilDestroyed()).subscribe((params) => {
        const accountId = minorCreditorRouteId(params.get('creditorAccountId'));
        if (accountId !== null) this.state.openNote(accountId);
      });
    } else {
      this.routeReads.connect(
        this.route.data.pipe(map((data) => data['creditor'] as MinorCreditorAccountLoad)),
        () => this.state.cancelPendingReads(),
        (account) => {
          this.focus.reset();
          this.state.initialise(account);
          this.focus.restoreHeading();
        },
      );
    }

    afterNextRender(() => {
      watchState(
        this.state,
        ({ unavailable }) => {
          // Remove stale links before another click can supersede the interceptor's redirect.
          if (unavailable) this.changeDetector.detectChanges();
        },
        { injector: this.injector },
      );
    });
  }

  protected refresh(): void {
    if (this.state.busy() || (this.creditorTab() && !this.state.canRefreshTab())) return;
    this.focus.track('refresh');
    this.state.refresh(!this.creditorTab());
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
