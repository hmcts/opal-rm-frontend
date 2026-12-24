import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { RespondentAccountDenialRecoveryService } from '../../../services/respondent-account-denial-recovery.service';

@Component({
  selector: 'app-respondent-account-denial-recovery',
  imports: [RouterLink, RouterOutlet],
  template: `
    <div class="govuk-grid-column-two-thirds">
      <a id="respondent-account-denied-go-back" class="govuk-back-link" [routerLink]="returnUrl" [replaceUrl]="true">
        Go back
      </a>
    </div>
    <router-outlet />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RespondentAccountDenialRecoveryComponent {
  protected readonly returnUrl = inject(RespondentAccountDenialRecoveryService).returnUrl();
}
