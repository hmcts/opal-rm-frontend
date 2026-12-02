import { NgTemplateOutlet } from '@angular/common';
import {
  afterNextRender,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  computed,
  inject,
  Injector,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { watchState } from '@ngrx/signals';
import { CustomDeferredLiveRegionAnnouncement } from '@hmcts/opal-frontend-common/components/custom/custom-deferred-live-region-announcement';
import {
  MojAlertComponent,
  MojAlertContentComponent,
  MojAlertHeadingComponent,
  MojAlertIconComponent,
  MojAlertTextComponent,
} from '@hmcts/opal-frontend-common/components/moj/moj-alert';
import { MojSubNavigationComponent } from '@hmcts/opal-frontend-common/components/moj/moj-sub-navigation';
import { AccountDetailsFreshnessComponent } from '../components/account-details-freshness/account-details-freshness.component';
import { AccountDetailsFocus } from '../utils/account-details-focus';
import { AccountDetailsReadService } from '../services/account-details-read.service';
import { MajorCreditorAccountAtAGlanceComponent } from './components/major-creditor-account-at-a-glance/major-creditor-account-at-a-glance.component';
import { MajorCreditorAccountHeaderComponent } from './components/major-creditor-account-header/major-creditor-account-header.component';
import { MajorCreditorAccountDetailsStore } from './stores/major-creditor-account-details.store';
import type { ResolvedMajorCreditorAccount } from './routing/major-creditor-account-details.resolver';

@Component({
  selector: 'app-cases-account-major-creditor-details',
  imports: [
    NgTemplateOutlet,
    CustomDeferredLiveRegionAnnouncement,
    MojSubNavigationComponent,
    MajorCreditorAccountAtAGlanceComponent,
    MajorCreditorAccountHeaderComponent,
    AccountDetailsFreshnessComponent,
    MojAlertComponent,
    MojAlertContentComponent,
    MojAlertHeadingComponent,
    MojAlertIconComponent,
    MojAlertTextComponent,
  ],
  providers: [MajorCreditorAccountDetailsStore, AccountDetailsReadService],
  templateUrl: './cases-account-major-creditor-details.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CasesAccountMajorCreditorDetailsComponent {
  private readonly focus: AccountDetailsFocus;
  private readonly route = inject(ActivatedRoute);
  private readonly injector = inject(Injector);
  private readonly changeDetector = inject(ChangeDetectorRef);

  protected readonly state = inject(MajorCreditorAccountDetailsStore);
  protected readonly header = computed(() => this.state.header().data?.body);
  protected readonly summary = computed(() => this.state.summary().data?.body);
  constructor() {
    this.focus = new AccountDetailsFocus(this.state, 'major-creditor');
    this.route.data.pipe(takeUntilDestroyed()).subscribe((data) => {
      this.focus.reset();
      this.state.initialise(data['creditor'] as ResolvedMajorCreditorAccount);
    });

    afterNextRender(() => {
      watchState(
        this.state,
        ({ unavailable }) => {
          // Remove stale links before another click can supersede the interceptor's redirect.
          if (unavailable) this.changeDetector.detectChanges();
        },
        { injector: this.injector },
      );
    });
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
