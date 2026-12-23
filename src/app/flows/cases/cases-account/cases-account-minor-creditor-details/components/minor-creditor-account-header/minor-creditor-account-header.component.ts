import type { AccountNoteLink } from '../../../utils/account-note-link';
import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CustomAccessibleMonetaryComponent } from '@hmcts/opal-frontend-common/components/custom/custom-accessible-monetary';
import { AccountSummaryHeadingComponent } from '../../../components/account-summary-heading/account-summary-heading.component';
import { CustomPageHeaderComponent } from '@hmcts/opal-frontend-common/components/custom/custom-page-header';
import { CustomSummaryMetricBarComponent } from '@hmcts/opal-frontend-common/components/custom/custom-summary-metric-bar';
import { CustomSummaryMetricBarItemComponent } from '@hmcts/opal-frontend-common/components/custom/custom-summary-metric-bar/custom-summary-metric-bar-item';
import { CustomSummaryMetricBarItemLabelComponent } from '@hmcts/opal-frontend-common/components/custom/custom-summary-metric-bar/custom-summary-metric-bar-item/custom-summary-metric-bar-item-label';
import { GovukTagComponent } from '@hmcts/opal-frontend-common/components/govuk/govuk-tag';
import type { MinorCreditorAccountHeaderSummary } from '../../../../../services/opal-maintenance-service/interfaces/opal-maintenance-minor-creditor-account.interface';
import { minorCreditorAccountDisplayName } from '../../utils/minor-creditor-account-display';

@Component({
  selector: 'app-minor-creditor-account-header',
  imports: [
    CustomAccessibleMonetaryComponent,
    RouterLink,
    AccountSummaryHeadingComponent,
    CustomPageHeaderComponent,
    CustomSummaryMetricBarComponent,
    CustomSummaryMetricBarItemComponent,
    CustomSummaryMetricBarItemLabelComponent,
    GovukTagComponent,
  ],
  templateUrl: './minor-creditor-account-header.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MinorCreditorAccountHeaderComponent {
  protected readonly name = minorCreditorAccountDisplayName;

  readonly header = input.required<MinorCreditorAccountHeaderSummary | undefined>();
  readonly noteLink = input.required<AccountNoteLink | null>();
}
