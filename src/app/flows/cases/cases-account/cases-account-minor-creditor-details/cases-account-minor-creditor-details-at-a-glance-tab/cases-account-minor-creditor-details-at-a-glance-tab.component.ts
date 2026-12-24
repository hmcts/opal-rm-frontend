import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MojBadgeComponent } from '@hmcts/opal-frontend-common/components/moj/moj-badge';
import type { MinorCreditorAccountAtAGlance } from '../../../../services/opal-maintenance-service/interfaces/opal-maintenance-minor-creditor-account.interface';
import { RESPONDENT_ACCOUNT_ROUTE } from '../../cases-account-respondent-details/routing/cases-account-respondent-navigation';
import { minorCreditorAccountDisplayName } from '../utils/minor-creditor-account-display';

@Component({
  selector: 'app-cases-account-minor-creditor-details-at-a-glance-tab',
  imports: [NgTemplateOutlet, RouterLink, MojBadgeComponent],
  templateUrl: './cases-account-minor-creditor-details-at-a-glance-tab.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CasesAccountMinorCreditorDetailsAtAGlanceTabComponent {
  protected readonly name = minorCreditorAccountDisplayName;
  protected readonly respondentRoute = RESPONDENT_ACCOUNT_ROUTE;
  protected readonly address = computed(
    () => this.summary().creditor.address?.lines?.filter((line) => line.trim()) ?? [],
  );
  readonly summary = input.required<MinorCreditorAccountAtAGlance>();
}
