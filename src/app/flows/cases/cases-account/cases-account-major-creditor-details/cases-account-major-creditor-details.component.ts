import { NgTemplateOutlet } from '@angular/common';
import {
  afterNextRender,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  computed,
  DOCUMENT,
  effect,
  inject,
  Injector,
  signal,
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
  private readonly route = inject(ActivatedRoute);
  private readonly document = inject(DOCUMENT);
  private readonly injector = inject(Injector);
  private readonly changeDetector = inject(ChangeDetectorRef);
  private readonly focusIntent = signal<'refresh' | 'header' | 'summary' | null>(null);

  protected readonly state = inject(MajorCreditorAccountDetailsStore);
  protected readonly header = computed(() => this.state.header().data?.body);
  protected readonly summary = computed(() => this.state.summary().data?.body);
  constructor() {
    this.route.data.pipe(takeUntilDestroyed()).subscribe((data) => {
      this.focusIntent.set(null);
      this.state.initialise(data['creditor'] as ResolvedMajorCreditorAccount);
    });

    afterNextRender(() => {
      this.focus('major-creditor-account-heading');
      watchState(
        this.state,
        ({ unavailable }) => {
          // Remove stale links before another click can supersede the interceptor's redirect.
          if (unavailable) this.changeDetector.detectChanges();
        },
        { injector: this.injector },
      );
    });
    effect(() => {
      const intent = this.focusIntent();
      if (!intent) return;
      if (intent === 'refresh' ? this.state.busy() : this.state[intent]().loading) return;
      this.focusIntent.set(null);
      if (this.state.unavailable()) return;
      let target = 'major-creditor-account-heading';
      if (intent === 'refresh') {
        target = this.state.confirmed()
          ? 'major-creditor-account-freshness-confirmation'
          : 'major-creditor-account-refresh';
      } else if (this.state[intent]().error) {
        target = 'major-creditor-account-retry-' + intent;
      } else if (intent === 'summary') {
        target = 'major-creditor-card-heading';
      }
      this.focusAfterSettlement(target);
    });
  }

  private focusAfterSettlement(id: string): void {
    afterNextRender(
      () => {
        if (this.document.activeElement === this.document.body) this.focus(id);
      },
      { injector: this.injector },
    );
  }

  private focus(id: string): void {
    this.document.getElementById(id)?.focus();
  }
  protected refresh(): void {
    if (this.state.busy()) return;
    this.focusIntent.set('refresh');
    this.state.refresh(true);
  }

  protected retry(kind: 'header' | 'summary'): void {
    this.focusIntent.set(kind);
    this.state.retry(kind);
  }

  protected dismiss(): void {
    this.state.dismissConfirmation();
    this.focusAfterSettlement('major-creditor-account-heading');
  }
}
