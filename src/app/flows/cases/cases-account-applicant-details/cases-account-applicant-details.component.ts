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
import { ActivatedRoute, RouterLink } from '@angular/router';
import { CustomDeferredLiveRegionAnnouncement } from '@hmcts/opal-frontend-common/components/custom/custom-deferred-live-region-announcement';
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
import { APPLICANT_ACCOUNT_ROUTE } from '../cases-account-details/routing/cases-account-details-root.constant';
import { RESPONDENT_ACCOUNT_ROUTE } from '../cases-account-respondent-details/routing/cases-account-respondent-navigation';
import { RespondentAccountReadService } from '../cases-account-respondent-details/services/respondent-account-read.service';
import type { ApplicantAccountName } from '../services/opal-maintenance-service/interfaces/opal-maintenance-applicant-account.interface';
import { ApplicantAccountState } from './applicant-account-state';
import { applicantAccountPath, applicantRouteId } from './applicant-route-context';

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
    CustomDeferredLiveRegionAnnouncement,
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
  providers: [ApplicantAccountState, RespondentAccountReadService],
  templateUrl: './cases-account-applicant-details.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CasesAccountApplicantDetailsComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly global = inject(GlobalStore);
  private readonly permissions = inject(PermissionsService);
  private readonly document = inject(DOCUMENT);
  private readonly injector = inject(Injector);
  private readonly focusIntent = signal<'refresh' | 'header' | 'summary' | null>(null);
  private readonly fragment = toSignal(this.route.fragment, { initialValue: this.route.snapshot.fragment });

  protected readonly state = inject(ApplicantAccountState);
  protected readonly note = this.route.snapshot.data['note'] === true;
  protected readonly applicantTab = computed(() => this.fragment() === 'applicant');
  protected readonly header = computed(() => this.state.header().data?.body);
  protected readonly summary = computed(() => this.state.summary().data?.body);
  protected readonly address = computed(
    () => this.summary()?.applicant.address?.lines?.filter((line) => line.trim()) ?? [],
  );
  protected readonly respondentRoute = RESPONDENT_ACCOUNT_ROUTE;
  protected readonly accountPath = computed(() => {
    const context = this.state.context();
    return context
      ? [APPLICANT_ACCOUNT_ROUTE, ...applicantAccountPath(context.applicantAccountId, context.respondentAccountId)]
      : [];
  });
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
      const respondentAccountId = applicantRouteId(params.get('respondentAccountId'));
      this.state.open({ applicantAccountId, respondentAccountId }, this.note);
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
      afterNextRender(() => this.focus(target), { injector: this.injector });
    });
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
    this.focus('applicant-account-heading');
  }
}
