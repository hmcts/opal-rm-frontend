import { DatePipe, NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MojBadgeComponent } from '@hmcts/opal-frontend-common/components/moj/moj-badge';
import type { ApplicantAccountAtAGlance } from '../../../../services/opal-maintenance-service/interfaces/opal-maintenance-applicant-account.interface';
import { RESPONDENT_ACCOUNT_ROUTE } from '../../cases-account-respondent-details/routing/cases-account-respondent-navigation';
import { applicantAccountDisplayName } from '../utils/applicant-account-display';

@Component({
  selector: 'app-cases-account-applicant-details-at-a-glance-tab',
  imports: [DatePipe, NgTemplateOutlet, RouterLink, MojBadgeComponent],
  templateUrl: './cases-account-applicant-details-at-a-glance-tab.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CasesAccountApplicantDetailsAtAGlanceTabComponent {
  protected readonly respondentRoute = RESPONDENT_ACCOUNT_ROUTE;
  protected readonly name = applicantAccountDisplayName;
  protected readonly address = computed(
    () => this.summary().applicant.address?.lines?.filter((line) => line.trim()) ?? [],
  );

  readonly summary = input.required<ApplicantAccountAtAGlance>();
}
