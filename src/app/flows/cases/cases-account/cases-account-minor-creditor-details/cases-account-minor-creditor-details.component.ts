import { CasesAccountCreditorTabComponent } from './components/cases-account-creditor-tab/cases-account-creditor-tab.component';
import { CustomAccessibleMonetaryComponent } from '@hmcts/opal-frontend-common/components/custom/custom-accessible-monetary';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CustomDeferredLiveRegionAnnouncement } from '@hmcts/opal-frontend-common/components/custom/custom-deferred-live-region-announcement';
import { MojSubNavigationComponent } from '@hmcts/opal-frontend-common/components/moj/moj-sub-navigation';
import { AccountSummaryHeaderComponent } from '../components/account-summary-header/account-summary-header.component';
import { AccountDetailsReadErrorComponent } from '../components/account-details-read-error/account-details-read-error.component';
import { MinorCreditorAccountChangeStore } from './stores/minor-creditor-account-change.store';
import { ACCOUNT_DETAILS_BANNER_MESSAGES } from '../constants/account-details-banner-messages.constant';
import { MINOR_CREDITOR_ACCOUNT_TAB } from '../routing/cases-account-details-root.constant';
import { AccountDetailsReadService } from '../services/account-details-read.service';
import { MinorCreditorAccountAtAGlanceComponent } from './components/minor-creditor-account-at-a-glance/minor-creditor-account-at-a-glance.component';
import { MinorCreditorAccountDetailsStore } from './stores/minor-creditor-account-details.store';
import { AccountDetailsBaseComponent } from '../components/abstract/account-details-base/account-details-base.component';
import { minorCreditorAccountDisplayName } from './utils/minor-creditor-account-display';
import type {
  MinorCreditorAccountHeaderSummary,
  MinorCreditorAccountAtAGlance,
} from '../../../services/opal-maintenance-service/interfaces/opal-maintenance-minor-creditor-account.interface';

@Component({
  selector: 'app-cases-account-minor-creditor-details',
  imports: [
    CustomAccessibleMonetaryComponent,
    CasesAccountCreditorTabComponent,
    RouterLink,
    CustomDeferredLiveRegionAnnouncement,
    MojSubNavigationComponent,
    MinorCreditorAccountAtAGlanceComponent,
    AccountSummaryHeaderComponent,
    AccountDetailsReadErrorComponent,
  ],
  providers: [MinorCreditorAccountDetailsStore, AccountDetailsReadService],
  templateUrl: './cases-account-minor-creditor-details.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CasesAccountMinorCreditorDetailsComponent extends AccountDetailsBaseComponent<
  MinorCreditorAccountHeaderSummary,
  MinorCreditorAccountAtAGlance
> {
  protected readonly name = minorCreditorAccountDisplayName;
  protected readonly creditorTabKey = MINOR_CREDITOR_ACCOUNT_TAB;
  constructor() {
    super(
      inject(MinorCreditorAccountDetailsStore),
      'minor-creditor',
      MINOR_CREDITOR_ACCOUNT_TAB,
      inject(MinorCreditorAccountChangeStore),
      ACCOUNT_DETAILS_BANNER_MESSAGES.minorCreditorUpdated,
    );
  }
}
