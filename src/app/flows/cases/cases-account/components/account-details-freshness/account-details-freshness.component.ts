import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import {
  MojAlertComponent,
  MojAlertContentComponent,
  MojAlertIconComponent,
  MojAlertTextComponent,
} from '@hmcts/opal-frontend-common/components/moj/moj-alert';

@Component({
  selector: 'app-account-details-freshness',
  imports: [MojAlertComponent, MojAlertContentComponent, MojAlertIconComponent, MojAlertTextComponent],
  templateUrl: './account-details-freshness.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AccountDetailsFreshnessComponent {
  readonly idPrefix = input.required<string>();
  readonly warning = input.required<boolean>();
  readonly confirmed = input.required<boolean>();
  readonly refreshDisabled = input.required<boolean>();
  readonly confirmationMessage = input('Information is up to date');
  readonly refresh = output<void>();
  readonly dismissConfirmation = output<void>();
}
