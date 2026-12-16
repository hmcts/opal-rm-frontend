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
import {
  ActivatedRoute,
  NavigationStart,
  NavigationEnd,
  NavigationCancel,
  NavigationCancellationCode,
  NavigationError,
  NavigationSkipped,
  Router,
  type Event as RouterNavigationEvent,
} from '@angular/router';
import { CasesRespondentDetailsFormComponent } from '../../../../components/cases-respondent-details-form/cases-respondent-details-form.component';
import type { ICasesRespondentDetailsForm } from '../../../../components/cases-respondent-details-form/interfaces/cases-respondent-details-form.interface';
import { AccountDetailsReadErrorComponent } from '../../../components/account-details-read-error/account-details-read-error.component';
import { AccountDetailsFreshnessComponent } from '../../../components/account-details-freshness/account-details-freshness.component';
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
  protected readonly state = inject(RespondentAccountChangeStore);
  protected readonly entries = computed(() => {
    const entry = this.state.entry();
    return entry ? [entry] : [];
  });
  protected returnPath = '';

  public constructor() {
    this.loadCommittedAccount();
    this.router.events.pipe(takeUntilDestroyed()).subscribe((event) => this.handleNavigation(event));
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

  private handleNavigation(event: RouterNavigationEvent): void {
    if (event instanceof NavigationStart) this.state.suspendRead();
    if (event instanceof NavigationEnd) this.loadCommittedAccount();
    if (
      event instanceof NavigationEnd ||
      event instanceof NavigationError ||
      event instanceof NavigationSkipped ||
      (event instanceof NavigationCancel &&
        event.code !== NavigationCancellationCode.Redirect &&
        event.code !== NavigationCancellationCode.SupersededByNewNavigation)
    ) {
      this.state.resumeRead();
    }
  }

  private loadCommittedAccount(): void {
    const id = Number(this.route.snapshot.parent!.paramMap.get('respondentAccountId'));
    if (id === this.accountId) return;
    this.accountId = id;
    this.returnPath = `${RESPONDENT_ACCOUNT_ROUTE}/${id}/details#respondent`;
    this.state.load(id);
  }

  private focusSaveError(): void {
    const failure = this.state.error();
    if (!failure) return;
    afterNextRender(
      () => {
        if (this.state.error() !== failure || this.document.activeElement !== this.document.body) return;
        const banner = this.element.nativeElement.querySelector<HTMLElement>('#respondent-change-error')!;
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

  protected returnToAccount(event?: Event): Promise<boolean> {
    event?.preventDefault();
    return this.router.navigate([RESPONDENT_ACCOUNT_ROUTE, this.accountId, 'details'], {
      fragment: 'respondent',
      info: RESPONDENT_ACTION_CANCEL_INFO,
    });
  }

  protected beforeUnload(event: BeforeUnloadEvent): void {
    if (this.state.dirty()) {
      event.preventDefault();
    }
  }
}
