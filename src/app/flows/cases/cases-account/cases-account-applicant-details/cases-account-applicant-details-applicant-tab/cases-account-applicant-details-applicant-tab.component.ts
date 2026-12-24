import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import {
  MojAlertComponent,
  MojAlertContentComponent,
  MojAlertIconComponent,
  MojAlertTextComponent,
} from '@hmcts/opal-frontend-common/components/moj/moj-alert';
import type { ApplicantAccountHeaderSummary } from '../../../../services/opal-maintenance-service/interfaces/opal-maintenance-applicant-account.interface';
import { AccountDetailsSummaryCardComponent } from '../../components/account-details-summary-card/account-details-summary-card.component';
import { AccountDetailsReadErrorComponent } from '../../components/account-details-read-error/account-details-read-error.component';
import { APPLICANT_ACCOUNT_ROUTE } from '../../routing/constants/cases-account-routing-paths.constant';
import { ApplicantAccountTabStore } from '../stores/applicant-account-tab.store';
import { applicantAccountCards } from '../utils/applicant-account-cards';
import { ACCOUNT_DETAILS_TAB_CONTENT_STYLES } from '../../constants/account-details-tab-content-styles.constant';

@Component({
  selector: 'app-cases-account-applicant-details-applicant-tab',
  imports: [
    AccountDetailsSummaryCardComponent,
    AccountDetailsReadErrorComponent,
    MojAlertComponent,
    MojAlertContentComponent,
    MojAlertIconComponent,
    MojAlertTextComponent,
  ],
  providers: [ApplicantAccountTabStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './cases-account-applicant-details-applicant-tab.component.html',
})
export class CasesAccountApplicantDetailsApplicantTabComponent {
  protected readonly state = inject(ApplicantAccountTabStore);
  protected readonly style = ACCOUNT_DETAILS_TAB_CONTENT_STYLES;
  protected readonly view = computed(() => {
    const account = this.state.data()?.body;
    return account ? { account, cards: applicantAccountCards(account) } : null;
  });
  protected readonly changeRoute = computed(() => [
    APPLICANT_ACCOUNT_ROUTE,
    this.header().applicantAccountId,
    'applicant',
    'change',
    ...(this.changeAccess() === 'denied' ? ['permission-denied'] : []),
  ]);

  readonly header = input.required<ApplicantAccountHeaderSummary>();
  readonly changeAccess = input.required<'hidden' | 'allowed' | 'denied'>();

  constructor() {
    this.state.connect(this.header);
  }
}
