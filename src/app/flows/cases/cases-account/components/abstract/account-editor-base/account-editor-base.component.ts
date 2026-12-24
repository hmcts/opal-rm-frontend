import { afterNextRender, DestroyRef, DOCUMENT, effect, ElementRef, inject, Injector } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { map } from 'rxjs';
import { AccountDetailsRouteReads } from '../../../routing/account-details-route-reads';
import type { AccountDetailsRouteLoad } from '../../../routing/interfaces/account-details-route-load.interface';
import type { AccountEditorSetupResult } from '../../../types/account-editor-setup-result.type';
import type { AccountEditorFacade } from '../../../interfaces/account-editor-facade.interface';
import type { AccountEditorNavigationConfig } from '../../../routing/interfaces/account-editor-navigation-config.interface';

export abstract class AccountEditorBaseComponent<Entry, Form> {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly document = inject(DOCUMENT);
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  private readonly fragment = toSignal(this.route.fragment, { initialValue: this.route.snapshot.fragment });
  protected readonly routeReads = new AccountDetailsRouteReads();
  protected returnPath = '';

  protected constructor(
    protected readonly state: AccountEditorFacade<Entry, Form>,
    private readonly config: AccountEditorNavigationConfig,
  ) {
    this.routeReads.connectEditor(
      this.route.data.pipe(
        map((data) => data[this.config.dataKey] as AccountDetailsRouteLoad<AccountEditorSetupResult<Entry>>),
      ),
      {
        begin: (id) => {
          const destination = this.router.createUrlTree([this.config.accountRoute, id, 'details'], {
            fragment: this.config.returnTab,
          });
          this.returnPath = this.router.serializeUrl(destination);
          this.state.begin(id);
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
          const section = this.element.nativeElement.querySelector<HTMLElement>(this.config.sectionTarget(fragment));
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
        const banner = editor.querySelector<HTMLElement>(`#${this.config.alertId}`)!;
        banner.tabIndex = -1;
        banner.focus();
      },
      { injector: this.injector },
    );
  }

  protected submit(event: { formData: Form }): void {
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
    const navigated = await this.router.navigateByUrl(this.returnPath, {
      info: this.config.navigationInfo,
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

  public get isDirty(): boolean {
    return this.state.dirty();
  }
}
