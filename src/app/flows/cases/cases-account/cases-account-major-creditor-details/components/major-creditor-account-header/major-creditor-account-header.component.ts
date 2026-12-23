import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { CustomAccessibleMonetaryComponent } from '@hmcts/opal-frontend-common/components/custom/custom-accessible-monetary';
import { AccountSummaryHeadingComponent } from '../../../components/account-summary-heading/account-summary-heading.component';
import { CustomPageHeaderComponent } from '@hmcts/opal-frontend-common/components/custom/custom-page-header';
import { CustomSummaryMetricBarComponent } from '@hmcts/opal-frontend-common/components/custom/custom-summary-metric-bar';
import { CustomSummaryMetricBarItemComponent } from '@hmcts/opal-frontend-common/components/custom/custom-summary-metric-bar/custom-summary-metric-bar-item';
import { CustomSummaryMetricBarItemLabelComponent } from '@hmcts/opal-frontend-common/components/custom/custom-summary-metric-bar/custom-summary-metric-bar-item/custom-summary-metric-bar-item-label';
import { GovukTagComponent } from '@hmcts/opal-frontend-common/components/govuk/govuk-tag';
import type { MajorCreditorAccountHeaderSummary } from '../../../../../services/opal-maintenance-service/interfaces/opal-maintenance-major-creditor-account.interface';

@Component({
  selector: 'app-major-creditor-account-header',
  imports: [
    CustomAccessibleMonetaryComponent,
    AccountSummaryHeadingComponent,
    CustomPageHeaderComponent,
    CustomSummaryMetricBarComponent,
    CustomSummaryMetricBarItemComponent,
    CustomSummaryMetricBarItemLabelComponent,
    GovukTagComponent,
  ],
  templateUrl: './major-creditor-account-header.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MajorCreditorAccountHeaderComponent {
  readonly header = input.required<MajorCreditorAccountHeaderSummary | undefined>();
}
