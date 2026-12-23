import { ApplicantAccountChangeStore } from './stores/applicant-account-change.store';
import { CasesAccountApplicantTabComponent } from './components/cases-account-applicant-tab/cases-account-applicant-tab.component';
import { CurrencyPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CustomDeferredLiveRegionAnnouncement } from '@hmcts/opal-frontend-common/components/custom/custom-deferred-live-region-announcement';
import { MojSubNavigationComponent } from '@hmcts/opal-frontend-common/components/moj/moj-sub-navigation';
import { ACCOUNT_DETAILS_BANNER_MESSAGES } from '../constants/account-details-banner-messages.constant';
import { AccountSummaryHeaderComponent } from '../components/account-summary-header/account-summary-header.component';
import { AccountDetailsReadErrorComponent } from '../components/account-details-read-error/account-details-read-error.component';
import { APPLICANT_ACCOUNT_TAB } from '../routing/cases-account-details-root.constant';
import { AccountDetailsReadService } from '../services/account-details-read.service';
import { ApplicantAccountAtAGlanceComponent } from './components/applicant-account-at-a-glance/applicant-account-at-a-glance.component';
import { ApplicantAccountDetailsStore } from './stores/applicant-account-details.store';
import { AccountDetailsBaseComponent } from '../components/abstract/account-details-base/account-details-base.component';
import { applicantAccountDisplayName } from './utils/applicant-account-display';
import type {
  ApplicantAccountHeaderSummary,
  ApplicantAccountAtAGlance,
} from '../../../services/opal-maintenance-service/interfaces/opal-maintenance-applicant-account.interface';

@Component({
  selector: 'app-cases-account-applicant-details',
  imports: [
    CurrencyPipe,
    CasesAccountApplicantTabComponent,
    RouterLink,
    CustomDeferredLiveRegionAnnouncement,
    MojSubNavigationComponent,
    ApplicantAccountAtAGlanceComponent,
    AccountSummaryHeaderComponent,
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
  protected readonly name = applicantAccountDisplayName;
  protected readonly applicantTabKey = APPLICANT_ACCOUNT_TAB;
  constructor() {
    super(
      inject(ApplicantAccountDetailsStore),
      'applicant',
      APPLICANT_ACCOUNT_TAB,
      inject(ApplicantAccountChangeStore),
      ACCOUNT_DETAILS_BANNER_MESSAGES.applicantUpdated,
    );
  }
}
