import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { AccountDetailsActionPlaceholderComponent } from '../../../components/account-details-action-placeholder/account-details-action-placeholder.component';
import { APPLICANT_ACCOUNT_ROUTE } from '../../../routing/cases-account-details-root.constant';

@Component({
  selector: 'app-applicant-account-change-placeholder',
  imports: [AccountDetailsActionPlaceholderComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-account-details-action-placeholder
      [heading]="data()['heading']"
      linkId="applicant-account-change-return"
      [returnRoute]="returnRoute()"
      returnFragment="applicant"
      [linkText]="data()['linkText']"
    />
  `,
})
export class ApplicantAccountChangePlaceholderComponent {
  private readonly route = inject(ActivatedRoute);
  protected readonly data = toSignal(this.route.data, { initialValue: this.route.snapshot.data });
  protected readonly returnRoute = computed(() => [
    APPLICANT_ACCOUNT_ROUTE,
    this.route.snapshot.paramMap.get('applicantAccountId'),
    'details',
  ]);
}
