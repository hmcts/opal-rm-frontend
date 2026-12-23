import type { AccountNoteLink } from '../../../utils/account-note-link';
import { CurrencyPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AccountSummaryHeadingComponent } from '../../../components/account-summary-heading/account-summary-heading.component';
import { CustomPageHeaderComponent } from '@hmcts/opal-frontend-common/components/custom/custom-page-header';
import { CustomSummaryMetricBarComponent } from '@hmcts/opal-frontend-common/components/custom/custom-summary-metric-bar';
import { CustomSummaryMetricBarItemComponent } from '@hmcts/opal-frontend-common/components/custom/custom-summary-metric-bar/custom-summary-metric-bar-item';
import { CustomSummaryMetricBarItemLabelComponent } from '@hmcts/opal-frontend-common/components/custom/custom-summary-metric-bar/custom-summary-metric-bar-item/custom-summary-metric-bar-item-label';
import { GovukTagComponent } from '@hmcts/opal-frontend-common/components/govuk/govuk-tag';
import type { ApplicantAccountHeaderSummary } from '../../../../../services/opal-maintenance-service/interfaces/opal-maintenance-applicant-account.interface';
import { applicantAccountDisplayName } from '../../utils/applicant-account-display';

@Component({
  selector: 'app-applicant-account-header',
  imports: [
    CurrencyPipe,
    RouterLink,
    AccountSummaryHeadingComponent,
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
  protected readonly name = applicantAccountDisplayName;

  readonly header = input.required<ApplicantAccountHeaderSummary | undefined>();
  readonly noteLink = input.required<AccountNoteLink | null>();
}
