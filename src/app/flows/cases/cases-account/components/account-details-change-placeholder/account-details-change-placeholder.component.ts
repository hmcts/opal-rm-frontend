import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { AccountDetailsActionPlaceholderComponent } from '../account-details-action-placeholder/account-details-action-placeholder.component';

@Component({
  selector: 'app-account-details-change-placeholder',
  imports: [AccountDetailsActionPlaceholderComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-account-details-action-placeholder
      [heading]="data()['heading']"
      [linkId]="data()['returnLinkId']"
      [returnRoute]="returnRoute()"
      [returnFragment]="data()['returnTab']"
      [linkText]="data()['linkText']"
    />
  `,
})
export class AccountDetailsChangePlaceholderComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly params = toSignal(this.route.paramMap, { initialValue: this.route.snapshot.paramMap });
  protected readonly data = toSignal(this.route.data, { initialValue: this.route.snapshot.data });
  protected readonly returnRoute = computed(() => [
    this.data()['accountRoute'],
    this.params().get(this.data()['idParam']),
    'details',
  ]);
}
