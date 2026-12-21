import { AccountDetailsActionPlaceholderComponent } from '../../../components/account-details-action-placeholder/account-details-action-placeholder.component';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { map } from 'rxjs';
import {
  RESPONDENT_ACCOUNT_ROUTE,
  RESPONDENT_ACTION_CANCEL_INFO,
  type RespondentAccountActionInfo,
  respondentAccountReturnFragment,
  respondentAccountTab,
} from '../../routing/cases-account-respondent-navigation';

@Component({
  selector: 'app-respondent-account-action-placeholder',
  imports: [AccountDetailsActionPlaceholderComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-account-details-action-placeholder
      [heading]="heading"
      linkId="respondent-account-placeholder-cancel"
      [returnRoute]="details()"
      [returnFragment]="returnFragment"
      [returnInfo]="cancelInfo"
      [linkText]="cancelText"
    />
  `,
})
export class RespondentAccountActionPlaceholderComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly navigation = inject(Router).currentNavigation();
  // Initial navigation can also receive history state after a reload.
  private readonly info = (this.navigation?.trigger === 'popstate'
    ? this.navigation.extras.state
    : this.navigation?.extras.info) as Partial<RespondentAccountActionInfo> | undefined;
  private readonly accountId = toSignal(
    this.route.parent!.paramMap.pipe(map((params) => params.get('respondentAccountId'))),
    { initialValue: this.route.parent!.snapshot.paramMap.get('respondentAccountId') },
  );
  protected readonly cancelInfo = RESPONDENT_ACTION_CANCEL_INFO;
  readonly heading = this.route.snapshot.data['actionHeading'] as string;
  readonly details = computed(() => [RESPONDENT_ACCOUNT_ROUTE, this.accountId(), 'details']);
  readonly cancelText = this.route.snapshot.data['cancelText'] ?? 'Cancel';
  readonly returnFragment = respondentAccountReturnFragment(
    respondentAccountTab(this.info?.returnTab ?? this.route.snapshot.data['returnTab']),
  );
}
