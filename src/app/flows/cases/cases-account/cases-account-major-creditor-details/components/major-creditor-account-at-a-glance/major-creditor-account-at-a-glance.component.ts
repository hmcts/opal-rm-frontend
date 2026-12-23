import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { MojBadgeComponent } from '@hmcts/opal-frontend-common/components/moj/moj-badge';
import type { MajorCreditorAccountAtAGlance } from '../../../../../services/opal-maintenance-service/interfaces/opal-maintenance-major-creditor-account.interface';

@Component({
  selector: 'app-major-creditor-account-at-a-glance',
  imports: [NgTemplateOutlet, MojBadgeComponent],
  templateUrl: './major-creditor-account-at-a-glance.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MajorCreditorAccountAtAGlanceComponent {
  protected readonly address = computed(
    () =>
      this.summary()
        .address?.lines?.filter((line) => line.trim())
        .slice(0, 5) ?? [],
  );
  readonly summary = input.required<MajorCreditorAccountAtAGlance>();
}
