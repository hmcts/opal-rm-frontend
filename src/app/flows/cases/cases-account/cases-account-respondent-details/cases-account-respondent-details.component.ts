import { NgTemplateOutlet } from '@angular/common';
import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  DOCUMENT,
  effect,
  ElementRef,
  inject,
  Injector,
  Renderer2,
  signal,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  MojAlertComponent,
  MojAlertContentComponent,
  MojAlertHeadingComponent,
  MojAlertIconComponent,
  MojAlertTextComponent,
} from '@hmcts/opal-frontend-common/components/moj/moj-alert';
import { MojSubNavigationComponent } from '@hmcts/opal-frontend-common/components/moj/moj-sub-navigation';
import { canViewApplicantAccounts } from '../utils/applicant-account-access';
import { PermissionsService } from '@hmcts/opal-frontend-common/services/permissions-service';
import { GlobalStore } from '@hmcts/opal-frontend-common/stores/global';
import { merge } from 'rxjs';
import { RespondentAccountAtAGlanceComponent } from './components/respondent-account-at-a-glance/respondent-account-at-a-glance.component';
import { RespondentAccountHeaderComponent } from './components/respondent-account-header/respondent-account-header.component';
import {
  RESPONDENT_ACCOUNT_DETAILS_FLAG,
  RESPONDENT_ACTION_CANCEL_INFO,
  type RespondentAccountActionInfo,
  respondentAccountReturnFragment,
  respondentAccountTab,
} from './routing/cases-account-respondent-navigation';
import type { ResolvedRespondentAccountDetails } from './routing/respondent-account-details.resolver';
import { RespondentAccountDetailsStore } from './stores/respondent-account-details.store';

const headingId = 'respondent-account-heading';

@Component({
  selector: 'app-cases-account-respondent-details',
  imports: [
    RouterLink,
    NgTemplateOutlet,
    MojSubNavigationComponent,
    MojAlertComponent,
    MojAlertContentComponent,
    MojAlertHeadingComponent,
    MojAlertIconComponent,
    MojAlertTextComponent,
    RespondentAccountHeaderComponent,
    RespondentAccountAtAGlanceComponent,
  ],
  providers: [RespondentAccountDetailsStore],
  templateUrl: './cases-account-respondent-details.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CasesAccountRespondentDetailsComponent {
  private readonly document = inject(DOCUMENT);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);
  private readonly globalStore = inject(GlobalStore);
  private readonly permissions = inject(PermissionsService);
  private readonly refreshing = signal(false);
  private readonly restoreCancelFocus = signal(
    inject(Router).currentNavigation()?.extras.info === RESPONDENT_ACTION_CANCEL_INFO,
  );

  private readonly route = inject(ActivatedRoute);
  private readonly fragment = toSignal(this.route.fragment, { initialValue: this.route.snapshot.fragment });

  protected readonly state = inject(RespondentAccountDetailsStore);
  protected readonly tab = computed(() => respondentAccountTab(this.fragment()));
  protected readonly tabs = [
    { key: 'at-a-glance', label: 'At a glance' },
    { key: 'respondent', label: 'Respondent' },
    { key: 'authority', label: 'Authority' },
  ] as const;
  protected readonly fragmentFor = respondentAccountReturnFragment;
  protected readonly actionInfo = computed<RespondentAccountActionInfo>(() => ({ returnTab: this.tab() }));
  protected readonly loadedHeader = computed(() => this.state.header().data?.body ?? null);
  protected readonly loadedSummary = computed(() => this.state.summary().data?.body ?? null);
  protected readonly showActions = computed(() => {
    const flags: Record<string, unknown> = this.globalStore.featureFlags();
    return this.loadedHeader() !== null && flags[RESPONDENT_ACCOUNT_DETAILS_FLAG] === true;
  });
  protected readonly canOpenApplicant = computed(
    () => this.showActions() && canViewApplicantAccounts(this.permissions, this.globalStore.userState()),
  );
  protected readonly loading = computed(
    () => this.state.header().phase === 'loading' || this.state.summary().phase === 'loading',
  );
  protected readonly readStatus = computed(() =>
    !this.refreshing() && this.state.summary().phase === 'loading' ? 'Loading account details' : '',
  );
  protected readonly headerError = computed(() => ({
    $implicit: this.state.header().error,
    read: 'header' as const,
    label: 'respondent account header',
  }));
  protected readonly summaryError = computed(() => ({
    $implicit: this.state.summary().error,
    read: 'summary' as const,
    label: 'at a glance',
  }));

  constructor() {
    const host = inject(ElementRef<HTMLElement>).nativeElement;
    const renderer = inject(Renderer2);
    afterNextRender(() => {
      // An existing account link can still be clicked before the terminal state renders.
      this.destroyRef.onDestroy(
        renderer.listen(
          host,
          'click',
          (event: MouseEvent) => {
            if (!this.state.unavailable()) return;
            event.preventDefault();
            event.stopPropagation();
          },
          { capture: true },
        ),
      );
    });

    merge(this.route.data, this.route.fragment)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        const { data, fragment } = this.route.snapshot;
        const details = data['respondentDetails'] as ResolvedRespondentAccountDetails | null;
        if (!details) return;
        if (this.state.open(details)) this.refreshing.set(false);
        this.state.selectTab(respondentAccountTab(fragment));
      });
    effect(() => {
      if (!this.restoreCancelFocus() || this.loading() || this.state.unavailable()) return;
      this.restoreCancelFocus.set(false);
      if (!this.state.freshness().warning) this.focusAfterSettlement(headingId);
    });
    effect(() => {
      if (!this.refreshing() || this.state.unavailable() || this.loading()) return;
      this.refreshing.set(false);
      const target = this.state.freshness().confirmed
        ? 'respondent-account-freshness-confirmation'
        : 'respondent-account-refresh';
      this.focusAfterSettlement(target);
    });
  }

  private focusAfterSettlement(id: string): void {
    afterNextRender(
      () => {
        if (this.document.activeElement === this.document.body) this.document.getElementById(id)?.focus();
      },
      { injector: this.injector },
    );
  }

  protected refreshAccount(): void {
    if (this.state.refresh()) this.refreshing.set(true);
  }

  protected dismissFreshness(): void {
    this.state.dismissConfirmation();
    this.focusAfterSettlement(headingId);
  }
}
