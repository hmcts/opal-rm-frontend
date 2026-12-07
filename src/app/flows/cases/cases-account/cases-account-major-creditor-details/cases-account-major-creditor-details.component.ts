import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { map } from 'rxjs';
import { AccountDetailsRouteReads } from '../routing/account-details-route-reads';
import { CustomDeferredLiveRegionAnnouncement } from '@hmcts/opal-frontend-common/components/custom/custom-deferred-live-region-announcement';
import { MojSubNavigationComponent } from '@hmcts/opal-frontend-common/components/moj/moj-sub-navigation';
import { AccountDetailsFreshnessComponent } from '../components/account-details-freshness/account-details-freshness.component';
import { AccountDetailsReadErrorComponent } from '../components/account-details-read-error/account-details-read-error.component';
import { AccountDetailsFocus } from '../utils/account-details-focus';
import { MajorCreditorAccountAtAGlanceComponent } from './components/major-creditor-account-at-a-glance/major-creditor-account-at-a-glance.component';
import { MajorCreditorAccountHeaderComponent } from './components/major-creditor-account-header/major-creditor-account-header.component';
import { MajorCreditorAccountDetailsStore } from './stores/major-creditor-account-details.store';
import type { MajorCreditorAccountLoad } from './routing/major-creditor-account-details.resolver';

@Component({
  selector: 'app-cases-account-major-creditor-details',
  imports: [
    CustomDeferredLiveRegionAnnouncement,
    MojSubNavigationComponent,
    MajorCreditorAccountAtAGlanceComponent,
    MajorCreditorAccountHeaderComponent,
    AccountDetailsFreshnessComponent,
    AccountDetailsReadErrorComponent,
  ],
  providers: [MajorCreditorAccountDetailsStore],
  templateUrl: './cases-account-major-creditor-details.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CasesAccountMajorCreditorDetailsComponent {
  private readonly focus: AccountDetailsFocus;
  private readonly route = inject(ActivatedRoute);
  protected readonly routeReads = new AccountDetailsRouteReads();

  protected readonly state = inject(MajorCreditorAccountDetailsStore);
  protected readonly header = computed(() => this.state.header().data?.body);
  protected readonly summary = computed(() => this.state.summary().data?.body);
  constructor() {
    this.focus = new AccountDetailsFocus(
      this.state,
      () => this.routeReads.leaving() || this.routeReads.opening(),
      'major-creditor',
    );
    this.routeReads.connect(
      this.route.data.pipe(map((data) => data['creditor'] as MajorCreditorAccountLoad)),
      () => {
        this.focus.suspend();
        this.state.cancelPendingReads();
      },
      (account) => {
        this.state.initialise(account);
        this.focus.restoreHeading();
      },
      () => this.focus.resume(),
    );
  }

  protected refresh(): void {
    if (this.state.busy()) return;
    this.focus.track('refresh');
    this.state.refresh(true);
  }

  protected retry(kind: 'header' | 'summary'): void {
    this.focus.track(kind);
    this.state.retry(kind);
  }

  protected dismiss(): void {
    this.state.dismissConfirmation();
    this.focus.restoreHeading();
  }
}
