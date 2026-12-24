import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, input, output, type TemplateRef } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CustomPageHeaderComponent } from '@hmcts/opal-frontend-common/components/custom/custom-page-header';
import { CustomSummaryMetricBarComponent } from '@hmcts/opal-frontend-common/components/custom/custom-summary-metric-bar';
import { CustomSummaryMetricBarItemComponent } from '@hmcts/opal-frontend-common/components/custom/custom-summary-metric-bar/custom-summary-metric-bar-item';
import { CustomSummaryMetricBarItemLabelComponent } from '@hmcts/opal-frontend-common/components/custom/custom-summary-metric-bar/custom-summary-metric-bar-item/custom-summary-metric-bar-item-label';
import { GovukTagComponent } from '@hmcts/opal-frontend-common/components/govuk/govuk-tag';
import type { AccountNoteLink } from '../utils/account-note-link';
import { AccountDetailsFreshnessComponent } from '../components/account-details-freshness/account-details-freshness.component';
import { CasesAccountSummaryHeadingComponent } from './cases-account-summary-heading/cases-account-summary-heading.component';

@Component({
  selector: 'app-cases-account-summary-header',
  imports: [
    NgTemplateOutlet,
    RouterLink,
    AccountDetailsFreshnessComponent,
    CasesAccountSummaryHeadingComponent,
    CustomPageHeaderComponent,
    CustomSummaryMetricBarComponent,
    CustomSummaryMetricBarItemComponent,
    CustomSummaryMetricBarItemLabelComponent,
    GovukTagComponent,
  ],
  templateUrl: './cases-account-summary-header.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CasesAccountSummaryHeaderComponent {
  readonly accountType = input.required<string>();
  readonly heading = input.required<string>();
  readonly tagLabel = input.required<string | null>();
  readonly accountNumber = input<string | null>();
  readonly tagClasses = input('govuk-tag govuk-tag--grey govuk-!-margin-bottom-3');
  readonly noteLink = input<AccountNoteLink | null>(null);

  readonly warning = input.required<boolean>();
  readonly confirmed = input.required<boolean>();
  readonly refreshDisabled = input.required<boolean>();
  readonly showFreshness = input(true);
  readonly savedMessage = input<string>();
  readonly savedConfirmation = input(false);

  readonly payoutTemplate = input<TemplateRef<unknown> | null>(null);
  readonly divider = input(true);

  readonly refresh = output<void>();
  readonly dismissConfirmation = output<void>();
  readonly dismissSaved = output<void>();
}
