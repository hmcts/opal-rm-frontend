import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'app-account-summary-heading',
  templateUrl: './account-summary-heading.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AccountSummaryHeadingComponent {
  readonly idPrefix = input.required<string>();
  readonly accountNumber = input<string | null>();
  readonly heading = input.required<string>();
}
