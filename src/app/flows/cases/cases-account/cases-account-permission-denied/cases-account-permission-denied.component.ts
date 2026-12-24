import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { CasesAccountPermissionDeniedContentComponent } from '../components/cases-account-permission-denied-content/cases-account-permission-denied-content.component';

@Component({
  selector: 'app-cases-account-permission-denied',
  imports: [CasesAccountPermissionDeniedContentComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-cases-account-permission-denied-content
      [heading]="data()['heading']"
      [linkId]="data()['returnLinkId']"
      [returnRoute]="returnRoute()"
      [returnFragment]="data()['returnTab']"
      [linkText]="data()['linkText']"
    />
  `,
})
export class CasesAccountPermissionDeniedComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly params = toSignal(this.route.paramMap, { initialValue: this.route.snapshot.paramMap });
  protected readonly data = toSignal(this.route.data, { initialValue: this.route.snapshot.data });
  protected readonly returnRoute = computed(() => [
    this.data()['accountRoute'],
    this.params().get(this.data()['idParam']),
    'details',
  ]);
}
