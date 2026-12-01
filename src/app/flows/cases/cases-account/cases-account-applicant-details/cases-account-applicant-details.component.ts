import { NgTemplateOutlet } from '@angular/common';
import {
  afterNextRender,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  computed,
  DOCUMENT,
  effect,
  inject,
  Injector,
  signal,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { watchState } from '@ngrx/signals';
import { CustomDeferredLiveRegionAnnouncement } from '@hmcts/opal-frontend-common/components/custom/custom-deferred-live-region-announcement';
import {
  MojAlertComponent,
  MojAlertContentComponent,
  MojAlertHeadingComponent,
  MojAlertIconComponent,
  MojAlertTextComponent,
} from '@hmcts/opal-frontend-common/components/moj/moj-alert';
import { MojSubNavigationComponent } from '@hmcts/opal-frontend-common/components/moj/moj-sub-navigation';
import { PermissionsService } from '@hmcts/opal-frontend-common/services/permissions-service';
import { GlobalStore } from '@hmcts/opal-frontend-common/stores/global';
import { PERMISSIONS } from '@app/constants/permissions.constant';
import { AccountDetailsFreshnessComponent } from '../components/account-details-freshness/account-details-freshness.component';
import { APPLICANT_ACCOUNT_ROUTE } from '../routing/cases-account-details-root.constant';
import { AccountDetailsReadService } from '../services/account-details-read.service';
import { ApplicantAccountAtAGlanceComponent } from './components/applicant-account-at-a-glance/applicant-account-at-a-glance.component';
import { ApplicantAccountHeaderComponent } from './components/applicant-account-header/applicant-account-header.component';
import { ApplicantAccountDetailsStore } from './stores/applicant-account-details.store';
import type { ResolvedApplicantAccount } from './routing/applicant-account-details.resolver';
import { applicantRouteId } from './routing/applicant-route-context';

@Component({
  selector: 'app-cases-account-applicant-details',
  imports: [
    NgTemplateOutlet,
    RouterLink,
    CustomDeferredLiveRegionAnnouncement,
    MojSubNavigationComponent,
    ApplicantAccountAtAGlanceComponent,
    ApplicantAccountHeaderComponent,
    AccountDetailsFreshnessComponent,
    MojAlertComponent,
    MojAlertContentComponent,
    MojAlertHeadingComponent,
    MojAlertIconComponent,
    MojAlertTextComponent,
  ],
  providers: [ApplicantAccountDetailsStore, AccountDetailsReadService],
  templateUrl: './cases-account-applicant-details.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CasesAccountApplicantDetailsComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly navigation = inject(Router).currentNavigation();
  private readonly global = inject(GlobalStore);
  private readonly permissions = inject(PermissionsService);
  private readonly document = inject(DOCUMENT);
  private readonly injector = inject(Injector);
  private readonly changeDetector = inject(ChangeDetectorRef);
  private readonly focusIntent = signal<'refresh' | 'header' | 'summary' | null>(null);
  private readonly fragment = toSignal(this.route.fragment, { initialValue: this.route.snapshot.fragment });

  protected readonly state = inject(ApplicantAccountDetailsStore);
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
  protected readonly actions = computed(() => {
    const businessUnit = this.header()?.businessUnitId;
    const roles = this.global.userState().business_unit_users ?? [];
    const permission = PERMISSIONS['account-maintenance'];
    if (!businessUnit || !roles.length || !this.permissions.hasPermissionAccess(permission, roles)) return 'hidden';
    return this.permissions.hasBusinessUnitPermissionAccess(permission, businessUnit, roles) ? 'allowed' : 'denied';
  });

  protected readonly noteDenialMessage = 'You do not have permission for this';
  protected readonly noteDenied = computed(() => this.header() !== undefined && this.actions() !== 'allowed');

  constructor() {
    if (this.note) {
      this.route.paramMap.pipe(takeUntilDestroyed()).subscribe((params) => {
        const accountId = applicantRouteId(params.get('applicantAccountId'));
        if (accountId !== null) this.state.openNote(accountId);
      });
    } else {
      this.route.data.pipe(takeUntilDestroyed()).subscribe((data) => {
        this.focusIntent.set(null);
        this.state.initialise(data['applicant'] as ResolvedApplicantAccount);
      });
    }

    afterNextRender(() => {
      this.focus('applicant-account-heading');
      watchState(
        this.state,
        ({ unavailable }) => {
          // Remove stale links before another click can supersede the interceptor's redirect.
          if (unavailable) this.changeDetector.detectChanges();
        },
        { injector: this.injector },
      );
    });
    effect(() => {
      const intent = this.focusIntent();
      if (!intent) return;
      if (intent === 'refresh' ? this.state.busy() : this.state[intent]().loading) return;
      this.focusIntent.set(null);
      if (this.state.unavailable()) return;
      let target = 'applicant-account-heading';
      if (intent === 'refresh') {
        target = this.state.confirmed() ? 'applicant-account-freshness-confirmation' : 'applicant-account-refresh';
      } else if (this.state[intent]().error) {
        target = 'applicant-account-retry-' + intent;
      } else if (intent === 'summary') {
        target = 'applicant-card-heading';
      }
      this.focusAfterSettlement(target);
    });
  }

  private focusAfterSettlement(id: string): void {
    afterNextRender(
      () => {
        if (this.document.activeElement === this.document.body) this.focus(id);
      },
      { injector: this.injector },
    );
  }

  private focus(id: string): void {
    this.document.getElementById(id)?.focus();
  }
  protected refresh(): void {
    if (this.state.busy() || (this.applicantTab() && !this.state.canRefreshTab())) return;
    this.focusIntent.set('refresh');
    this.state.refresh(!this.applicantTab());
  }

  protected retry(kind: 'header' | 'summary'): void {
    this.focusIntent.set(kind);
    this.state.retry(kind);
  }

  protected dismiss(): void {
    this.state.dismissConfirmation();
    this.focusAfterSettlement('applicant-account-heading');
  }
}
