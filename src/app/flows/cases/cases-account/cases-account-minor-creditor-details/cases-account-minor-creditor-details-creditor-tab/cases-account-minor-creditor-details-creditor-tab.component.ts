import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import type { MinorCreditorAccountHeaderSummary } from '../../../../services/opal-maintenance-service/interfaces/opal-maintenance-minor-creditor-account.interface';
import { AccountDetailsReadErrorComponent } from '../../components/account-details-read-error/account-details-read-error.component';
import { AccountDetailsSummaryCardComponent } from '../../components/account-details-summary-card/account-details-summary-card.component';
import { ACCOUNT_DETAILS_TAB_CONTENT_STYLES } from '../../constants/account-details-tab-content-styles.constant';
import { MINOR_CREDITOR_ACCOUNT_ROUTE } from '../../routing/constants/cases-account-routing-paths.constant';
import { MinorCreditorAccountTabStore } from '../stores/minor-creditor-account-tab.store';
import { minorCreditorAccountRows } from '../utils/minor-creditor-account-rows';

@Component({
  selector: 'app-cases-account-minor-creditor-details-creditor-tab',
  imports: [AccountDetailsReadErrorComponent, AccountDetailsSummaryCardComponent],
  providers: [MinorCreditorAccountTabStore],
  templateUrl: './cases-account-minor-creditor-details-creditor-tab.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CasesAccountMinorCreditorDetailsCreditorTabComponent {
  protected readonly state = inject(MinorCreditorAccountTabStore);
  protected readonly style = ACCOUNT_DETAILS_TAB_CONTENT_STYLES;
  protected readonly view = computed(() => {
    const details = this.state.data()?.body;
    return details
      ? {
          rows: minorCreditorAccountRows(details),
          withheld: details.bank.type !== 'None or not applicable' && details.bank.details == null,
        }
      : null;
  });
  protected readonly changeRoute = computed(() => [
    MINOR_CREDITOR_ACCOUNT_ROUTE,
    this.header().creditorAccountId,
    'creditor',
    'change',
    ...(this.changeAccess() === 'denied' ? ['permission-denied'] : []),
  ]);
  readonly header = input.required<MinorCreditorAccountHeaderSummary>();
  readonly changeAccess = input.required<'allowed' | 'denied' | 'hidden'>();

  constructor() {
    this.state.connect(this.header);
  }
}
