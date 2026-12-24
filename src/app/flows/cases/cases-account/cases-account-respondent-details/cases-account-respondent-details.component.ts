import { CASES_ACCOUNT_RESPONDENT_DETAILS_TABS } from './constants/cases-account-respondent-details-tabs.constant';
import { AccountNoteAddStore } from '../stores/account-note-add.store';
import { accountNoteLink } from '../utils/account-note-link';
import { ACCOUNT_NOTE_CONFIG } from '../routing/resolvers/account-note-add.resolver';
import { CommentChangeStore } from './stores/comment-change.store';
import { CaseTypeChangeStore } from './stores/case-type-change.store';
import { AuthorityChangeStore } from './stores/authority-change.store';
import { RespondentAccountChangeStore } from './stores/respondent-account-change.store';
import { CasesAccountSummaryHeaderComponent } from '../cases-account-summary-header/cases-account-summary-header.component';
import { ACCOUNT_DETAILS_BANNER_MESSAGES } from '../constants/account-details-banner-messages.constant';
import { PAGES_ROUTING_PATHS } from '@hmcts/opal-frontend-common/pages/routing/constants';
import { CasesAccountRespondentDetailsAuthorityTabComponent } from './cases-account-respondent-details-authority-tab/cases-account-respondent-details-authority-tab.component';
import { AccountDetailsReadErrorComponent } from '../components/account-details-read-error/account-details-read-error.component';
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
import {
  ActivatedRoute,
  NavigationStart,
  NavigationEnd,
  NavigationCancel,
  NavigationCancellationCode,
  NavigationError,
  NavigationSkipped,
  Router,
  RouterLink,
} from '@angular/router';
import { CustomSummaryMetricBarComponent } from '@hmcts/opal-frontend-common/components/custom/custom-summary-metric-bar';
import { CustomSummaryMetricBarItemComponent } from '@hmcts/opal-frontend-common/components/custom/custom-summary-metric-bar/custom-summary-metric-bar-item';
import { CustomSummaryMetricBarItemLabelComponent } from '@hmcts/opal-frontend-common/components/custom/custom-summary-metric-bar/custom-summary-metric-bar-item/custom-summary-metric-bar-item-label';
import { MojButtonMenuComponent } from '@hmcts/opal-frontend-common/components/moj/moj-button-menu';
import { accountDisplayName, headerRows } from './utils/respondent-account-display';
import { MojSubNavigationComponent } from '@hmcts/opal-frontend-common/components/moj/moj-sub-navigation';
import { GlobalStore } from '@hmcts/opal-frontend-common/stores/global';
import { PermissionsService } from '@hmcts/opal-frontend-common/services/permissions-service';
import { CasesAccountRespondentDetailsRespondentTabComponent } from './cases-account-respondent-details-respondent-tab/cases-account-respondent-details-respondent-tab.component';
import { canViewAccountDetails, getAccountMaintenanceAccess } from '../utils/account-details-access';
import { merge } from 'rxjs';
import { CasesAccountRespondentDetailsAtAGlanceTabComponent } from './cases-account-respondent-details-at-a-glance-tab/cases-account-respondent-details-at-a-glance-tab.component';
import { CASE_TYPE_SEGMENT, RESPONDENT_ACCOUNT_ROUTE } from '../routing/constants/cases-account-routing-paths.constant';
import { RELEASE_1C_RM_ACCOUNT_DETAILS_FEATURE_FLAG } from '../../constants/release-1c-rm-account-details-feature-flag.constant';
import { RESPONDENT_ACTION_CANCEL_INFO } from '../routing/constants/respondent-action-cancel-info.constant';
import { respondentAccountReturnFragment, respondentAccountTab } from '../routing/cases-account-respondent-navigation';
import type { RespondentAccountActionInfo } from '../routing/interfaces/respondent-account-action-info.interface';
import { AUTHORITY_TAB } from '../routing/constants/respondent-account-tabs.constant';
import type { ResolvedRespondentAccountDetails } from '../routing/interfaces/resolved-respondent-account-details.interface';
import { RespondentAccountDetailsStore } from './stores/respondent-account-details.store';

const metricStyles = new Map([
  ['Arrears', { background: 'govuk-blue-background-colour', text: 'govuk-white-text-colour' }],
  ['Balance', { background: 'govuk-lighter-blue-background-colour', text: 'govuk-dark-blue-text-colour' }],
]);

const terminalReadPaths = new Set(
  [PAGES_ROUTING_PATHS.children.permissionDenied, PAGES_ROUTING_PATHS.children.internalServerError].map(
    (path) => '/' + path,
  ),
);

const headingId = 'respondent-account-heading';

@Component({
  selector: 'app-cases-account-respondent-details',
  imports: [
    RouterLink,
    CasesAccountSummaryHeaderComponent,
    AccountDetailsReadErrorComponent,
    CustomSummaryMetricBarComponent,
    CustomSummaryMetricBarItemComponent,
    CustomSummaryMetricBarItemLabelComponent,
    MojButtonMenuComponent,
    MojSubNavigationComponent,
    CasesAccountRespondentDetailsRespondentTabComponent,
    CasesAccountRespondentDetailsAuthorityTabComponent,
    CasesAccountRespondentDetailsAtAGlanceTabComponent,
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
  private readonly router = inject(Router);
  private readonly refreshing = signal(false);
  private readonly restoreCancelFocus = signal(
    inject(Router).currentNavigation()?.extras.info === RESPONDENT_ACTION_CANCEL_INFO,
  );

  private readonly noteConfig = inject(ACCOUNT_NOTE_CONFIG);
  private readonly noteState = inject(AccountNoteAddStore);
  private readonly commentChangeState = inject(CommentChangeStore);
  private readonly caseTypeChangeState = inject(CaseTypeChangeStore);
  private readonly authorityChangeState = inject(AuthorityChangeStore);
  private readonly changeState = inject(RespondentAccountChangeStore);
  private readonly route = inject(ActivatedRoute);
  private readonly fragment = toSignal(this.route.fragment, { initialValue: this.route.snapshot.fragment });

  protected readonly savedMessage = signal<string>(ACCOUNT_DETAILS_BANNER_MESSAGES.respondentUpdated);
  protected readonly savedConfirmation = signal(false);

  protected readonly state = inject(RespondentAccountDetailsStore);
  protected readonly tab = computed(() => respondentAccountTab(this.fragment()));
  protected readonly authorityTabKey = AUTHORITY_TAB;
  protected readonly tabs = CASES_ACCOUNT_RESPONDENT_DETAILS_TABS;
  protected readonly fragmentFor = respondentAccountReturnFragment;
  protected readonly actionInfo = computed<RespondentAccountActionInfo>(() => ({ returnTab: this.tab() }));
  protected readonly loadedHeader = computed(() => this.state.header().data?.body ?? null);
  protected readonly canViewRespondentTab = computed(() =>
    canViewAccountDetails(this.permissions, this.globalStore.userState()),
  );
  protected readonly loadedParty = computed(() => this.state.party().data?.body ?? null);
  protected readonly loadedAuthority = computed(() => this.state.authority().data?.body ?? null);
  protected readonly loadedSummary = computed(() => this.state.summary().data?.body ?? null);
  protected readonly showActions = computed(() => {
    const flags: Record<string, unknown> = this.globalStore.featureFlags();
    return this.loadedHeader() !== null && flags[RELEASE_1C_RM_ACCOUNT_DETAILS_FEATURE_FLAG] === true;
  });
  protected readonly noteLink = computed(() => {
    const header = this.loadedHeader();
    if (!this.showActions() || !header) return null;
    return accountNoteLink(
      this.noteConfig,
      header.respondentAccountId,
      header.businessUnitId,
      respondentAccountReturnFragment(this.tab()),
      this.permissions,
      this.globalStore.userState(),
    );
  });
  protected readonly changeAccess = computed(() => {
    if (!this.showActions()) return 'hidden';
    return getAccountMaintenanceAccess(
      this.permissions,
      this.globalStore.userState(),
      this.loadedHeader()?.businessUnitId,
    );
  });
  protected readonly heading = computed(() => {
    const account = this.loadedHeader();
    return account ? accountDisplayName(account.name) : 'Respondent account details';
  });
  protected readonly metrics = computed(() => {
    const account = this.loadedHeader();
    if (!account) return null;

    return headerRows(account).map((row) => {
      const style = metricStyles.get(row.label);
      return { ...row, backgroundColour: style?.background ?? '', textColour: style?.text ?? '' };
    });
  });
  protected readonly caseTypeLink = computed(() => {
    const commands = [RESPONDENT_ACCOUNT_ROUTE, this.loadedHeader()?.respondentAccountId, CASE_TYPE_SEGMENT, 'change'];
    if (this.changeAccess() === 'denied') commands.push('permission-denied');
    return commands;
  });
  protected readonly canOpenApplicant = computed(
    () => this.showActions() && canViewAccountDetails(this.permissions, this.globalStore.userState()),
  );
  protected readonly loading = computed(
    () =>
      this.state.header().phase === 'loading' ||
      this.state.summary().phase === 'loading' ||
      this.state.party().phase === 'loading' ||
      this.state.authority().phase === 'loading',
  );
  protected readonly readStatus = computed(() =>
    !this.refreshing() &&
    (this.state.summary().phase === 'loading' ||
      this.state.party().phase === 'loading' ||
      this.state.authority().phase === 'loading')
      ? 'Loading account details'
      : '',
  );
  protected readonly tabError = computed(() => {
    switch (this.tab()) {
      case AUTHORITY_TAB:
        return {
          failure: this.state.authority().error,
          alertId: 'respondent-account-read-error-authority',
          label: 'authority details',
        };
      case 'respondent':
        return {
          failure: this.state.party().error,
          alertId: 'respondent-account-read-error-party',
          label: 'respondent details',
        };
      default:
        return {
          failure: this.state.summary().error,
          alertId: 'respondent-account-read-error-summary',
          label: 'at a glance',
        };
    }
  });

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

    this.router.events.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((event) => {
      if (event instanceof NavigationStart && !terminalReadPaths.has(event.url)) this.state.suspendActiveTabRead();
      if (
        (event instanceof NavigationCancel &&
          event.code !== NavigationCancellationCode.Redirect &&
          event.code !== NavigationCancellationCode.SupersededByNewNavigation) ||
        event instanceof NavigationError ||
        event instanceof NavigationSkipped ||
        event instanceof NavigationEnd
      )
        this.state.resumeActiveTabRead();
    });
    merge(this.route.data, this.route.fragment)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        const { data, fragment } = this.route.snapshot;
        const details = data['respondentDetails'] as ResolvedRespondentAccountDetails | null;
        if (!details) return;
        if (this.state.open(details)) {
          this.refreshing.set(false);
          this.consumeSavedChanges(details.accountId, fragment);
        } else if (fragment) {
          this.dismissOverviewConfirmation();
        }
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

  private consumeSavedChanges(accountId: number, fragment: string | null): void {
    const messages = ACCOUNT_DETAILS_BANNER_MESSAGES;
    const receipts = [
      { tab: null, saved: this.noteState.takeSaved(accountId), message: messages.noteAdded },
      { tab: null, saved: this.commentChangeState.takeSaved(accountId), message: messages.commentUpdated },
      { tab: null, saved: this.caseTypeChangeState.takeSaved(accountId), message: messages.caseTypeUpdated },
      { tab: AUTHORITY_TAB, saved: this.authorityChangeState.takeSaved(accountId), message: messages.authorityUpdated },
      { tab: 'respondent', saved: this.changeState.takeSaved(accountId), message: messages.respondentUpdated },
    ];
    const receipt = receipts.find((item) => item.saved && item.tab === fragment);
    this.savedConfirmation.set(!!receipt);
    if (receipt) this.savedMessage.set(receipt.message);
  }

  private dismissOverviewConfirmation(): void {
    const { caseTypeUpdated, commentUpdated, noteAdded } = ACCOUNT_DETAILS_BANNER_MESSAGES;
    const message = this.savedMessage();
    if (message === caseTypeUpdated || message === commentUpdated || message === noteAdded)
      this.savedConfirmation.set(false);
  }

  protected refreshAccount(): void {
    if (this.state.refresh()) {
      this.dismissOverviewConfirmation();
      this.refreshing.set(true);
    }
  }

  protected dismissFreshness(): void {
    this.state.dismissConfirmation();
    this.focusAfterSettlement(headingId);
  }
}
