import { CASES_ACCOUNT_MAJOR_CREDITOR_DETAILS_TABS } from './constants/cases-account-major-creditor-details-tabs.constant';
import { CustomAccessibleMonetaryComponent } from '@hmcts/opal-frontend-common/components/custom/custom-accessible-monetary';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { map } from 'rxjs';
import { AccountDetailsRouteReads } from '../routing/account-details-route-reads';
import { CustomDeferredLiveRegionAnnouncement } from '@hmcts/opal-frontend-common/components/custom/custom-deferred-live-region-announcement';
import { MojSubNavigationComponent } from '@hmcts/opal-frontend-common/components/moj/moj-sub-navigation';
import { CasesAccountSummaryHeaderComponent } from '../cases-account-summary-header/cases-account-summary-header.component';
import { AccountDetailsReadErrorComponent } from '../components/account-details-read-error/account-details-read-error.component';
import { AccountDetailsFocus } from '../utils/account-details-focus';
import { CasesAccountMajorCreditorDetailsAtAGlanceTabComponent } from './cases-account-major-creditor-details-at-a-glance-tab/cases-account-major-creditor-details-at-a-glance-tab.component';
import { MajorCreditorAccountDetailsStore } from './stores/major-creditor-account-details.store';
import type { MajorCreditorAccountLoad } from '../routing/resolvers/major-creditor-account-details.resolver';

@Component({
  selector: 'app-cases-account-major-creditor-details',
  imports: [
    CustomAccessibleMonetaryComponent,
    CustomDeferredLiveRegionAnnouncement,
    MojSubNavigationComponent,
    CasesAccountMajorCreditorDetailsAtAGlanceTabComponent,
    CasesAccountSummaryHeaderComponent,
    AccountDetailsReadErrorComponent,
  ],
  providers: [MajorCreditorAccountDetailsStore],
  templateUrl: './cases-account-major-creditor-details.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CasesAccountMajorCreditorDetailsComponent {
  private readonly focus: AccountDetailsFocus;
  private readonly route = inject(ActivatedRoute);
  protected readonly tabs = CASES_ACCOUNT_MAJOR_CREDITOR_DETAILS_TABS;
  protected readonly routeReads = new AccountDetailsRouteReads();
  protected readonly loading = computed(
    () => !this.routeReads.leaving() && (this.routeReads.opening() || this.state.busy()),
  );

  protected readonly state = inject(MajorCreditorAccountDetailsStore);
  protected readonly header = computed(() => this.state.header().data?.body);
  protected readonly summary = computed(() => this.state.summary().data?.body);
  constructor() {
    this.focus = new AccountDetailsFocus(
      this.state,
      () => this.routeReads.leaving() || this.routeReads.opening(),
      'major-creditor',
    );
    this.routeReads.connect(this.route.data.pipe(map((data) => data['creditor'] as MajorCreditorAccountLoad)), {
      atAGlance: () => true,
      cancel: () => {
        this.focus.suspend();
        this.state.cancelPendingReads();
      },
      selectTab: (active) => {
        this.state.selectTab(active);
        this.focus.resume();
      },
      initialise: (account) => {
        this.focus.reset();
        this.state.initialise(account);
        this.focus.restoreHeading();
      },
    });
  }

  protected refresh(): void {
    if (this.state.busy()) return;
    this.focus.track();
    this.state.refresh(true);
  }

  protected dismiss(): void {
    this.state.dismissConfirmation();
    this.focus.restoreHeading();
  }
}
