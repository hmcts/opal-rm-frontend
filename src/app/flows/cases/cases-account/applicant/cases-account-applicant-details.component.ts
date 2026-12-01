import { CurrencyPipe, DatePipe, NgTemplateOutlet } from '@angular/common';
import {
  afterNextRender,
  ChangeDetectionStrategy,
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
import { CustomPageHeaderComponent } from '@hmcts/opal-frontend-common/components/custom/custom-page-header';
import { CustomSummaryMetricBarComponent } from '@hmcts/opal-frontend-common/components/custom/custom-summary-metric-bar';
import { CustomSummaryMetricBarItemComponent } from '@hmcts/opal-frontend-common/components/custom/custom-summary-metric-bar/custom-summary-metric-bar-item';
import { CustomSummaryMetricBarItemLabelComponent } from '@hmcts/opal-frontend-common/components/custom/custom-summary-metric-bar/custom-summary-metric-bar-item/custom-summary-metric-bar-item-label';
import {
  MojAlertComponent,
  MojAlertContentComponent,
  MojAlertHeadingComponent,
  MojAlertIconComponent,
  MojAlertTextComponent,
} from '@hmcts/opal-frontend-common/components/moj/moj-alert';
import { GovukTagComponent } from '@hmcts/opal-frontend-common/components/govuk/govuk-tag';
import { MojBadgeComponent } from '@hmcts/opal-frontend-common/components/moj/moj-badge';
import { MojSubNavigationComponent } from '@hmcts/opal-frontend-common/components/moj/moj-sub-navigation';
import { PermissionsService } from '@hmcts/opal-frontend-common/services/permissions-service';
import { GlobalStore } from '@hmcts/opal-frontend-common/stores/global';
import { PERMISSIONS } from '@app/constants/permissions.constant';
import { AccountDetailsFreshnessComponent } from '../components/account-details-freshness/account-details-freshness.component';
import { AccountDetailsLoadingComponent } from '../components/account-details-loading/account-details-loading.component';
import { APPLICANT_ACCOUNT_ROUTE } from '../routing/cases-account-details-root.constant';
import { RESPONDENT_ACCOUNT_ROUTE } from '../respondent/routing/cases-account-respondent-navigation';
import { AccountDetailsReadService } from '../services/account-details-read.service';
import type { ApplicantAccountName } from '../../services/opal-maintenance-service/interfaces/opal-maintenance-applicant-account.interface';
import { ApplicantAccountDetailsStore } from './stores/applicant-account-details.store';
import { applicantRouteId } from './routing/applicant-route-context';

@Component({
  selector: 'app-cases-account-applicant-details',
  imports: [
    CurrencyPipe,
    DatePipe,
    NgTemplateOutlet,
    RouterLink,
    MojSubNavigationComponent,
    GovukTagComponent,
    MojBadgeComponent,
    AccountDetailsFreshnessComponent,
    AccountDetailsLoadingComponent,
    CustomPageHeaderComponent,
    CustomSummaryMetricBarComponent,
    CustomSummaryMetricBarItemComponent,
    CustomSummaryMetricBarItemLabelComponent,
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
  private readonly focusIntent = signal<'refresh' | 'header' | 'summary' | null>(null);
  private readonly fragment = toSignal(this.route.fragment, { initialValue: this.route.snapshot.fragment });

  protected readonly state = inject(ApplicantAccountDetailsStore);
  protected readonly note = this.route.snapshot.data['note'] === true;
  protected readonly applicantTab = computed(() => this.fragment() === 'applicant');
  protected readonly noteNavigation = computed(() => ({ returnTab: this.applicantTab() ? 'applicant' : undefined }));
  protected readonly returnTab =
    ((this.navigation?.extras.info as { returnTab?: unknown } | undefined)?.returnTab ??
      this.navigation?.extras.state?.['returnTab']) === 'applicant'
      ? 'applicant'
      : undefined;
  protected readonly header = computed(() => this.state.header().data?.body);
  protected readonly summary = computed(() => this.state.summary().data?.body);
  protected readonly address = computed(
    () => this.summary()?.applicant.address?.lines?.filter((line) => line.trim()) ?? [],
  );
  protected readonly respondentRoute = RESPONDENT_ACCOUNT_ROUTE;
  protected readonly applicantRoute = APPLICANT_ACCOUNT_ROUTE;
  protected readonly actions = computed(() => {
    const businessUnit = this.header()?.businessUnitId;
    const roles = this.global.userState()?.business_unit_users ?? [];
    const permission = PERMISSIONS['account-maintenance'];
    if (!businessUnit || !roles.length || !this.permissions.hasPermissionAccess(permission, roles)) return 'hidden';
    return this.permissions.hasBusinessUnitPermissionAccess(permission, businessUnit, roles) ? 'allowed' : 'denied';
  });

  constructor() {
    this.route.paramMap.pipe(takeUntilDestroyed()).subscribe((params) => {
      const applicantAccountId = applicantRouteId(params.get('applicantAccountId'));
      if (applicantAccountId === null) return;
      this.focusIntent.set(null);
      this.state.open(applicantAccountId, this.note);
    });

    afterNextRender(() => this.focus('applicant-account-heading'));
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
  protected name(value: ApplicantAccountName, organisation = false): string {
    if (organisation) return value.organisationName ?? '';
    return [value.title, value.forenames, value.surname?.toUpperCase()].filter(Boolean).join(' ');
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
