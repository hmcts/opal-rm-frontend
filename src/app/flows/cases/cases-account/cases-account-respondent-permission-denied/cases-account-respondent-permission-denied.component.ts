import { CasesAccountPermissionDeniedContentComponent } from '../components/cases-account-permission-denied-content/cases-account-permission-denied-content.component';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { map } from 'rxjs';
import { RESPONDENT_ACCOUNT_ROUTE } from '../routing/constants/cases-account-routing-paths.constant';
import { RESPONDENT_ACTION_CANCEL_INFO } from '../routing/constants/respondent-action-cancel-info.constant';
import { respondentAccountReturnFragment, respondentAccountTab } from '../routing/cases-account-respondent-navigation';

@Component({
  selector: 'app-cases-account-respondent-permission-denied',
  imports: [CasesAccountPermissionDeniedContentComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-cases-account-permission-denied-content
      [heading]="heading"
      linkId="respondent-account-placeholder-cancel"
      [returnRoute]="details()"
      [returnFragment]="returnFragment"
      [returnInfo]="cancelInfo"
      [linkText]="linkText"
    />
  `,
})
export class CasesAccountRespondentPermissionDeniedComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly accountId = toSignal(
    this.route.parent!.paramMap.pipe(map((params) => params.get('respondentAccountId'))),
    { initialValue: this.route.parent!.snapshot.paramMap.get('respondentAccountId') },
  );
  protected readonly cancelInfo = RESPONDENT_ACTION_CANCEL_INFO;
  readonly heading = this.route.snapshot.data['heading'] as string;
  readonly details = computed(() => [RESPONDENT_ACCOUNT_ROUTE, this.accountId(), 'details']);
  readonly linkText = this.route.snapshot.data['linkText'] as string;
  readonly returnFragment = respondentAccountReturnFragment(
    respondentAccountTab(this.route.snapshot.data['returnTab']),
  );
}
