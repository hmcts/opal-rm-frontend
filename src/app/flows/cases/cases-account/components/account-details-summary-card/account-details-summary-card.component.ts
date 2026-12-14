import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { GovukSummaryCardListComponent } from '@hmcts/opal-frontend-common/components/govuk/govuk-summary-card-list';
import {
  GovukSummaryListComponent,
  GovukSummaryListRowComponent,
} from '@hmcts/opal-frontend-common/components/govuk/govuk-summary-list';
import type { HeadingLevel } from '@hmcts/opal-frontend-common/types';
import type { AccountDetailsSummaryRow } from '../../interfaces/account-details-summary-row.interface';

@Component({
  selector: 'app-account-details-summary-card',
  imports: [RouterLink, GovukSummaryCardListComponent, GovukSummaryListComponent, GovukSummaryListRowComponent],
  templateUrl: './account-details-summary-card.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AccountDetailsSummaryCardComponent {
  readonly idPrefix = input.required<string>();
  readonly title = input.required<string>();
  readonly rows = input.required<readonly AccountDetailsSummaryRow[]>();
  readonly headingLevel = input<HeadingLevel>(2);
  readonly changeRoute = input<unknown[] | null>(null);
  readonly changeFragment = input<string>();
  readonly message = input<string | null>(null);
}
