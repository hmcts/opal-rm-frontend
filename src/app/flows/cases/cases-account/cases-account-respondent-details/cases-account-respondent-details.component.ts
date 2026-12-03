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
import { ActivatedRoute, NavigationEnd, Router, RouterLink } from '@angular/router';
import { CustomDeferredLiveRegionAnnouncement } from '@hmcts/opal-frontend-common/components/custom/custom-deferred-live-region-announcement';
import {
  MojAlertComponent,
  MojAlertContentComponent,
  MojAlertHeadingComponent,
  MojAlertIconComponent,
  MojAlertTextComponent,
} from '@hmcts/opal-frontend-common/components/moj/moj-alert';
import { MojSubNavigationComponent } from '@hmcts/opal-frontend-common/components/moj/moj-sub-navigation';
import { PermissionsService } from '@hmcts/opal-frontend-common/services/permissions-service';
import { GlobalStore } from '@hmcts/opal-frontend-common/stores/global';
import { distinctUntilChanged, filter, map, startWith } from 'rxjs';
import { RespondentAccountAtAGlanceComponent } from './components/respondent-account-at-a-glance/respondent-account-at-a-glance.component';
import { RespondentAccountHeaderComponent } from './components/respondent-account-header/respondent-account-header.component';
import {
  RESPONDENT_ACCOUNT_DETAILS_FLAG,
  type RespondentAccountActionInfo,
  respondentAccountReturnFragment,
  respondentAccountRouteId,
  respondentAccountTab,
} from './routing/cases-account-respondent-navigation';
import { CasesAccountRespondentTabComponent } from './components/cases-account-respondent-tab/cases-account-respondent-tab.component';
import { canViewAccountDetails, getAccountMaintenanceAccess } from '../utils/account-details-access';
import { AccountDetailsReadService } from '../services/account-details-read.service';
import {
  RespondentAccountDetailsStore,
  type RespondentAccountReadKind,
} from './stores/respondent-account-details.store';

const headingId = 'respondent-account-heading';

@Component({
  selector: 'app-cases-account-respondent-details',
  imports: [
    RouterLink,
    CustomDeferredLiveRegionAnnouncement,
    NgTemplateOutlet,
    MojSubNavigationComponent,
    MojAlertComponent,
    MojAlertContentComponent,
    MojAlertHeadingComponent,
    MojAlertIconComponent,
    MojAlertTextComponent,
    RespondentAccountHeaderComponent,
    RespondentAccountAtAGlanceComponent,
    CasesAccountRespondentTabComponent,
  ],
  providers: [RespondentAccountDetailsStore, AccountDetailsReadService],
  templateUrl: './cases-account-respondent-details.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CasesAccountRespondentDetailsComponent {
  private readonly document = inject(DOCUMENT);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);
  private readonly permissions = inject(PermissionsService);
  private readonly globalStore = inject(GlobalStore);
  private readonly focusIntent = signal<'refresh' | RespondentAccountReadKind | null>(null);

  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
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
  protected readonly canViewRespondentTab = computed(() =>
    canViewAccountDetails(this.permissions, this.globalStore.userState()),
  );
  protected readonly loadedParty = computed(() => this.state.party().data?.body ?? null);
  protected readonly changeAccess = computed(() =>
    getAccountMaintenanceAccess(this.permissions, this.globalStore.userState(), this.loadedHeader()?.businessUnitId),
  );
  protected readonly loadedSummary = computed(() => this.state.summary().data?.body ?? null);
  protected readonly showActions = computed(() => {
    const flags: Record<string, unknown> = this.globalStore.featureFlags();
    return this.loadedHeader() !== null && flags[RESPONDENT_ACCOUNT_DETAILS_FLAG] === true;
  });
  protected readonly loading = computed(
    () => this.state.header().phase === 'loading' || this.state[this.state.activeRead()]().phase === 'loading',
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

  protected readonly partyError = computed(() => ({
    $implicit: this.state.party().error,
    read: 'party' as const,
    label: 'respondent details',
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
      this.document.getElementById(headingId)?.focus();
      this.router.events
        .pipe(
          filter((event) => event instanceof NavigationEnd),
          startWith(null),
          map(() => ({
            id: respondentAccountRouteId(this.route.parent?.snapshot.paramMap.get('respondentAccountId') ?? null),
            read:
              respondentAccountTab(this.route.snapshot.fragment) === 'respondent'
                ? ('party' as const)
                : ('summary' as const),
          })),
          distinctUntilChanged((left, right) => left.id === right.id && left.read === right.read),
          takeUntilDestroyed(this.destroyRef),
        )
        .subscribe(({ id, read }) => {
          if (id === null || (read === 'party' && !this.canViewRespondentTab())) return;
          this.focusIntent.set(null);
          this.state.open(id, null, read);
        });
    });

    effect(() => this.restoreOperationFocus());
  }

  private restoreOperationFocus(): void {
    const intent = this.focusIntent();
    if (!intent || this.state.unavailable()) return;
    if (intent === 'refresh') {
      if (this.loading()) return;
      const target = this.state.freshness().confirmed
        ? 'respondent-account-freshness-confirmation'
        : 'respondent-account-refresh';
      this.focusAfterSettlement(target);
    } else {
      const phase = this.state[intent]().phase;
      if (phase === 'loading') return;
      const successTarget = intent === 'party' ? 'respondent-tab-party-details-heading' : headingId;
      this.focusAfterSettlement(phase === 'error' ? 'respondent-account-retry-' + intent : successTarget);
    }
    this.focusIntent.set(null);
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
    if (this.loading()) return;
    this.focusIntent.set('refresh');
    this.state.refresh();
  }

  protected retryRead(read: RespondentAccountReadKind): void {
    if (this.state[read]().phase !== 'error') return;
    this.focusIntent.set(read);
    this.state.retry(read);
  }

  protected dismissFreshness(): void {
    this.state.dismissConfirmation();
    this.focusAfterSettlement(headingId);
  }
}
