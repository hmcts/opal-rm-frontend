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
import { APPLICANT_ACCOUNT_ROUTE } from '../routing/cases-account-details-root.constant';
import { getAccountNoteAccess } from '../utils/account-details-access';
import { AccountDetailsFocus } from '../utils/account-details-focus';
import { AccountDetailsReadService } from '../services/account-details-read.service';
import { ApplicantAccountAtAGlanceComponent } from './components/applicant-account-at-a-glance/applicant-account-at-a-glance.component';
import { ApplicantAccountHeaderComponent } from './components/applicant-account-header/applicant-account-header.component';
import { ApplicantAccountDetailsStore } from './stores/applicant-account-details.store';
import type { ApplicantAccountLoad } from './routing/applicant-account-details.resolver';
import { applicantRouteId } from './routing/applicant-route-context';

@Component({
  selector: 'app-cases-account-applicant-details',
  imports: [
    RouterLink,
    CustomDeferredLiveRegionAnnouncement,
    MojSubNavigationComponent,
    ApplicantAccountAtAGlanceComponent,
    ApplicantAccountHeaderComponent,
    AccountDetailsFreshnessComponent,
    AccountDetailsReadErrorComponent,
  ],
  providers: [ApplicantAccountDetailsStore, AccountDetailsReadService],
  templateUrl: './cases-account-applicant-details.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CasesAccountApplicantDetailsComponent {
  private readonly focus: AccountDetailsFocus;
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly navigation = this.router.currentNavigation();
  private readonly global = inject(GlobalStore);
  private readonly permissions = inject(PermissionsService);
  private readonly injector = inject(Injector);
  private readonly changeDetector = inject(ChangeDetectorRef);
  private readonly fragment = toSignal(this.route.fragment, { initialValue: this.route.snapshot.fragment });

  protected readonly state = inject(ApplicantAccountDetailsStore);
  protected readonly routeReads = new AccountDetailsRouteReads();
  protected readonly loading = computed(
    () => !this.routeReads.leaving() && (this.routeReads.opening() || this.state.busy()),
  );
  protected readonly note = this.route.snapshot.data['note'] === true;
  protected readonly applicantTab = computed(() => this.fragment() === 'applicant');
  protected readonly returnTab =
    ((this.navigation?.extras.info as { returnTab?: unknown } | undefined)?.returnTab ??
      this.navigation?.extras.state?.['returnTab']) === 'applicant'
      ? 'applicant'
      : undefined;
  protected readonly header = computed(() => this.state.header().data?.body);
  protected readonly summary = computed(() => this.state.summary().data?.body);
  protected readonly applicantRoute = APPLICANT_ACCOUNT_ROUTE;
  protected readonly actions = computed(() =>
    getAccountNoteAccess(this.permissions, this.global.userState(), this.header()?.businessUnitId),
  );

  protected readonly noteDenialMessage = 'You do not have permission for this';
  protected readonly noteDenied = computed(() => this.header() !== undefined && this.actions() !== 'allowed');

  constructor() {
    this.focus = new AccountDetailsFocus(
      this.state,
      () => this.routeReads.leaving() || this.routeReads.opening(),
      'applicant',
    );
    if (this.note) {
      this.route.paramMap.pipe(takeUntilDestroyed()).subscribe((params) => {
        const accountId = applicantRouteId(params.get('applicantAccountId'));
        if (accountId !== null) this.state.openNote(accountId);
      });
    } else {
      this.routeReads.connect(
        this.route.data.pipe(map((data) => data['applicant'] as ApplicantAccountLoad)),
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
    if (this.state.busy() || (this.applicantTab() && !this.state.canRefreshTab())) return;
    this.focus.track('refresh');
    this.state.refresh(!this.applicantTab());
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
