import { CASES_ACCOUNT_APPLICANT_DETAILS_TABS } from './constants/cases-account-applicant-details-tabs.constant';
import { ApplicantAccountChangeStore } from './stores/applicant-account-change.store';
import { CasesAccountApplicantDetailsApplicantTabComponent } from './cases-account-applicant-details-applicant-tab/cases-account-applicant-details-applicant-tab.component';
import { CurrencyPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CustomDeferredLiveRegionAnnouncement } from '@hmcts/opal-frontend-common/components/custom/custom-deferred-live-region-announcement';
import { MojSubNavigationComponent } from '@hmcts/opal-frontend-common/components/moj/moj-sub-navigation';
import { ACCOUNT_DETAILS_BANNER_MESSAGES } from '../constants/account-details-banner-messages.constant';
import { CasesAccountSummaryHeaderComponent } from '../cases-account-summary-header/cases-account-summary-header.component';
import { AccountDetailsReadErrorComponent } from '../components/account-details-read-error/account-details-read-error.component';
import { APPLICANT_ACCOUNT_TAB } from '../routing/constants/cases-account-routing-paths.constant';
import { AccountDetailsReadService } from '../services/account-details-read.service';
import { CasesAccountApplicantDetailsAtAGlanceTabComponent } from './cases-account-applicant-details-at-a-glance-tab/cases-account-applicant-details-at-a-glance-tab.component';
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
    CasesAccountApplicantDetailsApplicantTabComponent,
    RouterLink,
    CustomDeferredLiveRegionAnnouncement,
    MojSubNavigationComponent,
    CasesAccountApplicantDetailsAtAGlanceTabComponent,
    CasesAccountSummaryHeaderComponent,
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
  protected readonly tabs = CASES_ACCOUNT_APPLICANT_DETAILS_TABS;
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
