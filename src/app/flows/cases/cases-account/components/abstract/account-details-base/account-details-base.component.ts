import { afterNextRender, ChangeDetectorRef, computed, inject, signal, Injector } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { watchState } from '@ngrx/signals';
import { PermissionsService } from '@hmcts/opal-frontend-common/services/permissions-service';
import { GlobalStore } from '@hmcts/opal-frontend-common/stores/global';
import { map } from 'rxjs';
import { AccountDetailsRouteReads, type AccountDetailsRouteLoad } from '../../../routing/account-details-route-reads';
import {
  APPLICANT_ACCOUNT_ID_PARAM,
  MINOR_CREDITOR_ACCOUNT_TAB,
  MINOR_CREDITOR_ACCOUNT_ID_PARAM,
  APPLICANT_ACCOUNT_TAB,
} from '../../../routing/cases-account-details-root.constant';
import type { ResolvedAccountDetails } from '../../../services/account-details-read.service';
import type { AccountDetailsStore } from '../../../stores/with-account-details-reads';
import { getAccountMaintenanceAccess } from '../../../utils/account-details-access';
import { AccountDetailsFocus } from '../../../utils/account-details-focus';

const ACCOUNT_ID_PARAMS = {
  [APPLICANT_ACCOUNT_TAB]: APPLICANT_ACCOUNT_ID_PARAM,
  [MINOR_CREDITOR_ACCOUNT_TAB]: MINOR_CREDITOR_ACCOUNT_ID_PARAM,
} as const;

export abstract class AccountDetailsBaseComponent<Header extends { businessUnitId: number }, Summary> {
  private readonly focus: AccountDetailsFocus;
  private readonly route = inject(ActivatedRoute);
  private readonly navigation = inject(Router).currentNavigation();
  private readonly global = inject(GlobalStore);
  private readonly permissions = inject(PermissionsService);
  private readonly injector = inject(Injector);
  private readonly changeDetector = inject(ChangeDetectorRef);
  private readonly fragment = toSignal(this.route.fragment, { initialValue: this.route.snapshot.fragment });

  protected readonly savedConfirmation = signal(false);
  protected readonly routeReads = new AccountDetailsRouteReads();
  protected readonly loading = computed(
    () => !this.routeReads.leaving() && (this.routeReads.opening() || this.state.busy()),
  );
  protected readonly note = this.route.snapshot.data['note'] === true;
  protected readonly detailsTab = computed(() => this.fragment() === this.tab);
  protected readonly returnTab =
    ((this.navigation?.extras.info as { returnTab?: unknown } | undefined)?.returnTab ??
      this.navigation?.extras.state?.['returnTab']) === this.tab
      ? this.tab
      : undefined;
  protected readonly header = computed(() => this.state.header().data?.body);
  protected readonly summary = computed(() => this.state.summary().data?.body);
  protected readonly actions = computed(() =>
    getAccountMaintenanceAccess(this.permissions, this.global.userState(), this.header()?.businessUnitId),
  );

  protected readonly noteDenialMessage = 'You do not have permission for this';
  protected readonly noteDenied = computed(() => this.header() !== undefined && this.actions() !== 'allowed');

  protected constructor(
    protected readonly state: AccountDetailsStore<Header, Summary>,
    accountType: string,
    private readonly tab: keyof typeof ACCOUNT_ID_PARAMS,
    routeId: (value: string | null) => number | null,
    receipt: { takeSaved(accountId: number): boolean },
  ) {
    this.focus = new AccountDetailsFocus(
      this.state,
      () => this.routeReads.leaving() || this.routeReads.opening(),
      accountType,
    );
    if (this.note) {
      this.focus.restoreHeading();
      this.route.paramMap.pipe(takeUntilDestroyed()).subscribe((params) => {
        const accountId = routeId(params.get(ACCOUNT_ID_PARAMS[tab]));
        if (accountId !== null) this.state.openNote(accountId);
      });
    } else {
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
            this.state.selectTab(active);
            this.focus.resume();
          },
          initialise: (account) => {
            this.focus.reset();
            this.state.initialise(account);
            this.savedConfirmation.set(receipt.takeSaved(account.accountId));
            this.focus.restoreHeading();
          },
        },
      );
    }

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
    this.focus.track();
    this.state.refresh(!this.detailsTab());
  }

  protected dismissSaved(): void {
    this.savedConfirmation.set(false);
    this.focus.restoreHeading();
  }

  protected dismiss(): void {
    this.state.dismissConfirmation();
    this.focus.restoreHeading();
  }
}
