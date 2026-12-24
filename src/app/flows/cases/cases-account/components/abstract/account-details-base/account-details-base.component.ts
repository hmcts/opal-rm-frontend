import { afterNextRender, ChangeDetectorRef, computed, inject, signal, Injector } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { watchState } from '@ngrx/signals';
import { PermissionsService } from '@hmcts/opal-frontend-common/services/permissions-service';
import { GlobalStore } from '@hmcts/opal-frontend-common/stores/global';
import { map } from 'rxjs';
import { AccountDetailsRouteReads } from '../../../routing/account-details-route-reads';
import type { AccountDetailsRouteLoad } from '../../../routing/interfaces/account-details-route-load.interface';
import {
  MINOR_CREDITOR_ACCOUNT_TAB,
  APPLICANT_ACCOUNT_TAB,
} from '../../../routing/constants/cases-account-routing-paths.constant';
import type { ResolvedAccountDetails } from '../../../services/account-details-read.service';
import type { AccountDetailsStore } from '../../../stores/with-account-details-reads';
import { getAccountMaintenanceAccess } from '../../../utils/account-details-access';
import { AccountDetailsFocus } from '../../../utils/account-details-focus';
import { AccountNoteAddStore } from '../../../stores/account-note-add.store';
import { ACCOUNT_DETAILS_BANNER_MESSAGES } from '../../../constants/account-details-banner-messages.constant';
import { accountNoteLink } from '../../../utils/account-note-link';
import { ACCOUNT_NOTE_CONFIG } from '../../../routing/resolvers/account-note-add.resolver';

export abstract class AccountDetailsBaseComponent<Header extends { businessUnitId: number }, Summary> {
  private readonly focus: AccountDetailsFocus;
  private readonly route = inject(ActivatedRoute);
  private readonly noteConfig = inject(ACCOUNT_NOTE_CONFIG);
  private readonly global = inject(GlobalStore);
  private readonly permissions = inject(PermissionsService);
  private readonly injector = inject(Injector);
  private readonly changeDetector = inject(ChangeDetectorRef);
  private readonly fragment = toSignal(this.route.fragment, { initialValue: this.route.snapshot.fragment });

  private readonly noteReceipt = inject(AccountNoteAddStore);
  protected readonly savedMessage = signal('');
  protected readonly savedConfirmation = computed(() => !!this.savedMessage());
  protected readonly routeReads = new AccountDetailsRouteReads();
  protected readonly loading = computed(
    () => !this.routeReads.leaving() && (this.routeReads.opening() || this.state.busy()),
  );
  protected readonly detailsTab = computed(() => this.fragment() === this.tab);
  protected readonly header = computed(() => this.state.header().data?.body);
  protected readonly summary = computed(() => this.state.summary().data?.body);
  protected readonly actions = computed(() =>
    getAccountMaintenanceAccess(this.permissions, this.global.userState(), this.header()?.businessUnitId),
  );

  protected readonly noteLink = computed(() =>
    accountNoteLink(
      this.noteConfig,
      this.state.accountId(),
      this.header()?.businessUnitId,
      this.detailsTab() ? this.tab : undefined,
      this.permissions,
      this.global.userState(),
    ),
  );

  protected constructor(
    protected readonly state: AccountDetailsStore<Header, Summary>,
    accountType: string,
    private readonly tab: typeof APPLICANT_ACCOUNT_TAB | typeof MINOR_CREDITOR_ACCOUNT_TAB,
    receipt: { takeSaved(accountId: number): boolean },
    changeMessage: string,
  ) {
    this.focus = new AccountDetailsFocus(
      this.state,
      () => this.routeReads.leaving() || this.routeReads.opening(),
      accountType,
    );
    this.routeReads.connect(
      this.route.data.pipe(
        map((data) => data[tab] as AccountDetailsRouteLoad<ResolvedAccountDetails<Header, Summary>>),
      ),
      {
        atAGlance: () => !this.detailsTab(),
        cancel: () => {
          this.focus.suspend();
          this.state.cancelPendingReads();
        },
        selectTab: (active) => {
          if (!active) this.dismissNote();
          this.state.selectTab(active);
          this.focus.resume();
        },
        initialise: (account) => {
          this.focus.reset();
          this.state.initialise(account);
          const changed = receipt.takeSaved(account.accountId);
          const added = this.noteReceipt.takeSaved(account.accountId);
          const confirmation = changed ? changeMessage : '';
          this.savedMessage.set(added && !this.detailsTab() ? ACCOUNT_DETAILS_BANNER_MESSAGES.noteAdded : confirmation);
          this.focus.restoreHeading();
        },
      },
    );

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

  private dismissNote(): void {
    if (this.savedMessage() === ACCOUNT_DETAILS_BANNER_MESSAGES.noteAdded) this.savedMessage.set('');
  }

  protected refresh(): void {
    if (this.state.busy()) return;
    if (this.state.warning()) this.dismissNote();
    this.focus.track();
    this.state.refresh(!this.detailsTab());
  }

  protected dismissSaved(): void {
    this.savedMessage.set('');
    this.focus.restoreHeading();
  }

  protected dismiss(): void {
    this.state.dismissConfirmation();
    this.focus.restoreHeading();
  }
}
