import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { RespondentAccountAuthority } from '../../../../services/opal-maintenance-service/interfaces/opal-maintenance-respondent-authority.interface';
import { AccountDetailsSummaryCardComponent } from '../../components/account-details-summary-card/account-details-summary-card.component';
import { ACCOUNT_DETAILS_TAB_CONTENT_STYLES } from '../../constants/account-details-tab-content-styles.constant';
import { AUTHORITY_TAB } from '../../routing/constants/respondent-account-tabs.constant';
import { RESPONDENT_ACCOUNT_ROUTE } from '../../routing/constants/cases-account-routing-paths.constant';
import { respondentAuthorityRows } from '../utils/respondent-authority-display';

@Component({
  selector: 'app-cases-account-respondent-details-authority-tab',
  imports: [AccountDetailsSummaryCardComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './cases-account-respondent-details-authority-tab.component.html',
})
export class CasesAccountRespondentDetailsAuthorityTabComponent {
  protected readonly style = ACCOUNT_DETAILS_TAB_CONTENT_STYLES;
  protected readonly rows = computed(() => respondentAuthorityRows(this.authority()));
  protected readonly changeRoute = computed(() => {
    if (this.changeAccess() === 'hidden') return null;
    return [
      RESPONDENT_ACCOUNT_ROUTE,
      this.authority().respondentAccountId,
      AUTHORITY_TAB,
      'change',
      ...(this.changeAccess() === 'denied' ? ['permission-denied'] : []),
    ];
  });

  readonly authority = input.required<RespondentAccountAuthority>();
  readonly changeAccess = input.required<'hidden' | 'allowed' | 'denied'>();
}
