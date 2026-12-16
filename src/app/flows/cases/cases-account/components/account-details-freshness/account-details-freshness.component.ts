import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import {
  MojAlertComponent,
  MojAlertContentComponent,
  MojAlertIconComponent,
  MojAlertTextComponent,
} from '@hmcts/opal-frontend-common/components/moj/moj-alert';
import { ACCOUNT_DETAILS_BANNER_MESSAGES } from '../../constants/account-details-banner-messages.constant';

@Component({
  selector: 'app-account-details-freshness',
  imports: [MojAlertComponent, MojAlertContentComponent, MojAlertIconComponent, MojAlertTextComponent],
  templateUrl: './account-details-freshness.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AccountDetailsFreshnessComponent {
  protected readonly warningMessage = ACCOUNT_DETAILS_BANNER_MESSAGES.outdated;

  readonly idPrefix = input.required<string>();
  readonly warning = input.required<boolean>();
  readonly confirmed = input.required<boolean>();
  readonly refreshDisabled = input.required<boolean>();
  readonly confirmationMessage = input<string>(ACCOUNT_DETAILS_BANNER_MESSAGES.latest);
  readonly refresh = output<void>();
  readonly dismissConfirmation = output<void>();
}
