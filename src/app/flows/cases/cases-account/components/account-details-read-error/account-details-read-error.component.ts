import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import {
  MojAlertComponent,
  MojAlertContentComponent,
  MojAlertHeadingComponent,
  MojAlertIconComponent,
  MojAlertTextComponent,
} from '@hmcts/opal-frontend-common/components/moj/moj-alert';
import type { AccountDetailsReadError } from '../../services/account-details-read.service';

@Component({
  selector: 'app-account-details-read-error',
  imports: [
    MojAlertComponent,
    MojAlertContentComponent,
    MojAlertHeadingComponent,
    MojAlertIconComponent,
    MojAlertTextComponent,
  ],
  templateUrl: './account-details-read-error.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AccountDetailsReadErrorComponent {
  readonly failure = input.required<AccountDetailsReadError | null>();
  readonly label = input.required<string>();
  readonly alertId = input.required<string>();
}
