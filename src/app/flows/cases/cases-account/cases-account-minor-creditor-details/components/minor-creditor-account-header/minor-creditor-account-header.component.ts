import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CustomAccessibleMonetaryComponent } from '@hmcts/opal-frontend-common/components/custom/custom-accessible-monetary';
import { CustomPageHeaderComponent } from '@hmcts/opal-frontend-common/components/custom/custom-page-header';
import { CustomSummaryMetricBarComponent } from '@hmcts/opal-frontend-common/components/custom/custom-summary-metric-bar';
import { CustomSummaryMetricBarItemComponent } from '@hmcts/opal-frontend-common/components/custom/custom-summary-metric-bar/custom-summary-metric-bar-item';
import { CustomSummaryMetricBarItemLabelComponent } from '@hmcts/opal-frontend-common/components/custom/custom-summary-metric-bar/custom-summary-metric-bar-item/custom-summary-metric-bar-item-label';
import { GovukTagComponent } from '@hmcts/opal-frontend-common/components/govuk/govuk-tag';
import type { MinorCreditorAccountHeaderSummary } from '../../../../services/opal-maintenance-service/interfaces/opal-maintenance-minor-creditor-account.interface';
import { MINOR_CREDITOR_ACCOUNT_ROUTE } from '../../../routing/cases-account-details-root.constant';
import { minorCreditorAccountDisplayName } from '../../utils/minor-creditor-account-display';

@Component({
  selector: 'app-minor-creditor-account-header',
  imports: [
    CustomAccessibleMonetaryComponent,
    RouterLink,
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
  protected readonly minorCreditorRoute = MINOR_CREDITOR_ACCOUNT_ROUTE;
  protected readonly name = minorCreditorAccountDisplayName;
  protected readonly noteNavigation = computed(() => ({ returnTab: this.returnTab() }));

  readonly header = input.required<MinorCreditorAccountHeaderSummary | undefined>();
  readonly showActions = input.required<boolean>();
  readonly returnTab = input<'creditor'>();
}
