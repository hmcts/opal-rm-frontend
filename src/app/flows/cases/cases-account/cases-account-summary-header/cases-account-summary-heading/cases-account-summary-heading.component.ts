import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'app-cases-account-summary-heading',
  templateUrl: './cases-account-summary-heading.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CasesAccountSummaryHeadingComponent {
  readonly idPrefix = input.required<string>();
  readonly accountNumber = input<string | null>();
  readonly heading = input.required<string>();
}
