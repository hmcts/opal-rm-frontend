import { CurrencyPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CustomPageHeaderComponent } from '@hmcts/opal-frontend-common/components/custom/custom-page-header';
import { CustomSummaryMetricBarComponent } from '@hmcts/opal-frontend-common/components/custom/custom-summary-metric-bar';
import { CustomSummaryMetricBarItemComponent } from '@hmcts/opal-frontend-common/components/custom/custom-summary-metric-bar/custom-summary-metric-bar-item';
import { CustomSummaryMetricBarItemLabelComponent } from '@hmcts/opal-frontend-common/components/custom/custom-summary-metric-bar/custom-summary-metric-bar-item/custom-summary-metric-bar-item-label';
import { GovukTagComponent } from '@hmcts/opal-frontend-common/components/govuk/govuk-tag';
import type { ApplicantAccountHeaderSummary } from '../../../../services/opal-maintenance-service/interfaces/opal-maintenance-applicant-account.interface';
import { APPLICANT_ACCOUNT_ROUTE, APPLICANT_ACCOUNT_TAB } from '../../../routing/cases-account-details-root.constant';
import { applicantAccountDisplayName } from '../../utils/applicant-account-display';

@Component({
  selector: 'app-applicant-account-header',
  imports: [
    CurrencyPipe,
    RouterLink,
    CustomPageHeaderComponent,
    CustomSummaryMetricBarComponent,
    CustomSummaryMetricBarItemComponent,
    CustomSummaryMetricBarItemLabelComponent,
    GovukTagComponent,
  ],
  templateUrl: './applicant-account-header.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ApplicantAccountHeaderComponent {
  protected readonly applicantRoute = APPLICANT_ACCOUNT_ROUTE;
  protected readonly name = applicantAccountDisplayName;
  protected readonly noteNavigation = computed(() => ({ returnTab: this.returnTab() }));

  readonly header = input.required<ApplicantAccountHeaderSummary | undefined>();
  readonly showActions = input.required<boolean>();
  readonly returnTab = input<typeof APPLICANT_ACCOUNT_TAB>();
}
