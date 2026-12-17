import { ApplicantAccountChangeStore } from './stores/applicant-account-change.store';
import { CasesAccountApplicantTabComponent } from './components/cases-account-applicant-tab/cases-account-applicant-tab.component';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CustomDeferredLiveRegionAnnouncement } from '@hmcts/opal-frontend-common/components/custom/custom-deferred-live-region-announcement';
import { MojSubNavigationComponent } from '@hmcts/opal-frontend-common/components/moj/moj-sub-navigation';
import { ACCOUNT_DETAILS_BANNER_MESSAGES } from '../constants/account-details-banner-messages.constant';
import { AccountDetailsFreshnessComponent } from '../components/account-details-freshness/account-details-freshness.component';
import { AccountDetailsReadErrorComponent } from '../components/account-details-read-error/account-details-read-error.component';
import { APPLICANT_ACCOUNT_ROUTE, APPLICANT_ACCOUNT_TAB } from '../routing/cases-account-details-root.constant';
import { AccountDetailsReadService } from '../services/account-details-read.service';
import { ApplicantAccountAtAGlanceComponent } from './components/applicant-account-at-a-glance/applicant-account-at-a-glance.component';
import { ApplicantAccountHeaderComponent } from './components/applicant-account-header/applicant-account-header.component';
import { ApplicantAccountDetailsStore } from './stores/applicant-account-details.store';
import { applicantRouteId } from './routing/applicant-route-context';
import { AccountDetailsBaseComponent } from '../components/abstract/account-details-base/account-details-base.component';
import type {
  ApplicantAccountHeaderSummary,
  ApplicantAccountAtAGlance,
} from '../../services/opal-maintenance-service/interfaces/opal-maintenance-applicant-account.interface';

@Component({
  selector: 'app-cases-account-applicant-details',
  imports: [
    CasesAccountApplicantTabComponent,
    RouterLink,
    CustomDeferredLiveRegionAnnouncement,
    MojSubNavigationComponent,
    ApplicantAccountAtAGlanceComponent,
    ApplicantAccountHeaderComponent,
    AccountDetailsFreshnessComponent,
    AccountDetailsReadErrorComponent,
  ],
  providers: [ApplicantAccountDetailsStore, AccountDetailsReadService],
  templateUrl: './cases-account-applicant-details.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CasesAccountApplicantDetailsComponent extends AccountDetailsBaseComponent<
  ApplicantAccountHeaderSummary,
  ApplicantAccountAtAGlance
> {
  protected readonly savedMessage = ACCOUNT_DETAILS_BANNER_MESSAGES.applicantUpdated;

  protected readonly accountRoute = APPLICANT_ACCOUNT_ROUTE;
  protected readonly applicantTabKey = APPLICANT_ACCOUNT_TAB;
  constructor() {
    super(
      inject(ApplicantAccountDetailsStore),
      'applicant',
      APPLICANT_ACCOUNT_TAB,
      applicantRouteId,
      inject(ApplicantAccountChangeStore),
    );
  }
}
