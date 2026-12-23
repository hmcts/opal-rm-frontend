import { CasesAccountCreditorTabComponent } from './components/cases-account-creditor-tab/cases-account-creditor-tab.component';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CustomDeferredLiveRegionAnnouncement } from '@hmcts/opal-frontend-common/components/custom/custom-deferred-live-region-announcement';
import { MojSubNavigationComponent } from '@hmcts/opal-frontend-common/components/moj/moj-sub-navigation';
import { AccountDetailsFreshnessComponent } from '../components/account-details-freshness/account-details-freshness.component';
import { AccountDetailsReadErrorComponent } from '../components/account-details-read-error/account-details-read-error.component';
import { MinorCreditorAccountChangeStore } from './stores/minor-creditor-account-change.store';
import { ACCOUNT_DETAILS_BANNER_MESSAGES } from '../constants/account-details-banner-messages.constant';
import {
  MINOR_CREDITOR_ACCOUNT_TAB,
  MINOR_CREDITOR_ACCOUNT_ROUTE,
} from '../routing/cases-account-details-root.constant';
import { AccountDetailsReadService } from '../services/account-details-read.service';
import { MinorCreditorAccountAtAGlanceComponent } from './components/minor-creditor-account-at-a-glance/minor-creditor-account-at-a-glance.component';
import { MinorCreditorAccountHeaderComponent } from './components/minor-creditor-account-header/minor-creditor-account-header.component';
import { MinorCreditorAccountDetailsStore } from './stores/minor-creditor-account-details.store';
import { creditorRouteId } from '../routing/creditor-route-id';
import { AccountDetailsBaseComponent } from '../components/abstract/account-details-base/account-details-base.component';
import type {
  MinorCreditorAccountHeaderSummary,
  MinorCreditorAccountAtAGlance,
} from '../../services/opal-maintenance-service/interfaces/opal-maintenance-minor-creditor-account.interface';

@Component({
  selector: 'app-cases-account-minor-creditor-details',
  imports: [
    CasesAccountCreditorTabComponent,
    RouterLink,
    CustomDeferredLiveRegionAnnouncement,
    MojSubNavigationComponent,
    MinorCreditorAccountAtAGlanceComponent,
    MinorCreditorAccountHeaderComponent,
    AccountDetailsFreshnessComponent,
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
  protected readonly savedMessage = ACCOUNT_DETAILS_BANNER_MESSAGES.minorCreditorUpdated;
  protected readonly creditorTabKey = MINOR_CREDITOR_ACCOUNT_TAB;
  protected readonly accountRoute = MINOR_CREDITOR_ACCOUNT_ROUTE;
  constructor() {
    super(
      inject(MinorCreditorAccountDetailsStore),
      'minor-creditor',
      MINOR_CREDITOR_ACCOUNT_TAB,
      creditorRouteId,
      inject(MinorCreditorAccountChangeStore),
    );
  }
}
