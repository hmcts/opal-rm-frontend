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
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { map } from 'rxjs';
import { AccountDetailsRouteReads, type AccountDetailsRouteLoad } from '../../../routing/account-details-route-reads';
import type { AccountEditorSetupResult } from '../../../types/account-editor-setup-result.type';
import type { RespondentAccountChangeEntry } from '../../interfaces/respondent-account-change-entry.interface';
import { CasesRespondentDetailsFormComponent } from '../../../../components/cases-respondent-details-form/cases-respondent-details-form.component';
import type { ICasesRespondentDetailsForm } from '../../../../components/cases-respondent-details-form/interfaces/cases-respondent-details-form.interface';
import { AccountDetailsReadErrorComponent } from '../../../components/account-details-read-error/account-details-read-error.component';
import { AccountDetailsFreshnessComponent } from '../../../components/account-details-freshness/account-details-freshness.component';
import { ACCOUNT_DETAILS_BANNER_MESSAGES } from '../../../constants/account-details-banner-messages.constant';
import {
  RESPONDENT_ACCOUNT_ROUTE,
  RESPONDENT_ACTION_CANCEL_INFO,
  RESPONDENT_CHANGE_SECTIONS,
} from '../../routing/cases-account-respondent-navigation';
import { RespondentAccountChangeStore } from '../../stores/respondent-account-change.store';

@Component({
  selector: 'app-cases-account-respondent-change',
  imports: [CasesRespondentDetailsFormComponent, AccountDetailsReadErrorComponent, AccountDetailsFreshnessComponent],
  templateUrl: './cases-account-respondent-change.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(window:beforeunload)': 'beforeUnload($event)' },
})
export class CasesAccountRespondentChangeComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly document = inject(DOCUMENT);
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  private readonly fragment = toSignal(this.route.fragment, { initialValue: this.route.snapshot.fragment });
  private accountId = 0;
  protected readonly savedMessage = ACCOUNT_DETAILS_BANNER_MESSAGES.respondentUpdated;
  protected readonly routeReads = new AccountDetailsRouteReads();
  protected readonly state = inject(RespondentAccountChangeStore);
  protected readonly entries = computed(() => {
    const entry = this.state.entry();
    return entry ? [entry] : [];
  });
  protected returnPath = '';

  public constructor() {
    this.routeReads.connectEditor(
      this.route.data.pipe(
        map(
          (data) =>
            data['respondentChange'] as AccountDetailsRouteLoad<AccountEditorSetupResult<RespondentAccountChangeEntry>>,
        ),
      ),
      {
        begin: (id) => {
          this.accountId = id;
          this.returnPath = `${RESPONDENT_ACCOUNT_ROUTE}/${id}/details#respondent`;
          this.state.begin();
        },
        initialise: (result) => this.state.initialise(result),
      },
    );
    effect((onCleanup) => {
      const entry = this.state.entry();
      const fragment = this.fragment();
      if (!entry) return;
      const render = afterNextRender(
        () => {
          const id =
            Object.values(RESPONDENT_CHANGE_SECTIONS).find((section) => section === fragment) ??
            RESPONDENT_CHANGE_SECTIONS.party;
          const section = this.element.nativeElement.querySelector<HTMLElement>(
            `#create_casefile_respondent_details_${id.replaceAll('-', '_')}`,
          );
          const target = section?.matches('h1,h2') ? section : section?.querySelector<HTMLElement>('h2');
          const active = this.document.activeElement;
          if (target && (active === this.document.body || this.element.nativeElement.contains(active))) {
            target.setAttribute('tabindex', '-1');
            target.focus();
          }
        },
        { injector: this.injector },
      );
      onCleanup(() => render.destroy());
    });
    this.destroyRef.onDestroy(() => {
      const destination = this.router.currentNavigation()?.finalUrl;
      const returningToAccount = destination !== undefined && this.router.serializeUrl(destination) === this.returnPath;
      this.state.close(returningToAccount);
    });
  }

  private focusSaveError(): void {
    const failure = this.state.error();
    if (!failure) return;
    afterNextRender(
      () => {
        const editor = this.element.nativeElement;
        const active = this.document.activeElement;
        // The browser can retain focus inside the form as the pending lock is removed.
        const focusInForm = editor.querySelector('form')?.contains(active);
        if (this.state.error() !== failure || (active !== this.document.body && !focusInForm)) return;
        const banner = editor.querySelector<HTMLElement>('#respondent-change-error')!;
        banner.tabIndex = -1;
        banner.focus();
      },
      { injector: this.injector },
    );
  }

  protected submit(event: ICasesRespondentDetailsForm): void {
    this.state
      .save(event.formData)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((saved) => {
        if (saved && !this.router.currentNavigation()) void this.returnToAccount();
        if (!saved) this.focusSaveError();
      });
  }

  protected async returnToAccount(event?: Event): Promise<boolean> {
    event?.preventDefault();
    const navigated = await this.router.navigate([RESPONDENT_ACCOUNT_ROUTE, this.accountId, 'details'], {
      fragment: 'respondent',
      info: RESPONDENT_ACTION_CANCEL_INFO,
    });
    if (!navigated) {
      afterNextRender(
        () => {
          if (this.state.phase() === 'saved' && this.document.activeElement === this.document.body) {
            this.element.nativeElement.querySelector<HTMLAnchorElement>('#account-editor-return')!.focus();
          }
        },
        { injector: this.injector },
      );
    }
    return navigated;
  }

  protected beforeUnload(event: BeforeUnloadEvent): void {
    if (this.state.dirty()) {
      event.preventDefault();
    }
  }
}
