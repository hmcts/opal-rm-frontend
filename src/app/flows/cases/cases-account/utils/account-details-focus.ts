import { afterNextRender, DOCUMENT, effect, inject, Injector, signal } from '@angular/core';

interface FocusReadState {
  busy(): boolean;
  confirmed(): boolean;
  warning(): boolean;
  unavailable(): boolean;
}

/** Each account page owns its pending focus alongside its feature-scoped store. */
export class AccountDetailsFocus {
  private readonly document = inject(DOCUMENT);
  private readonly injector = inject(Injector);
  private readonly pendingRefresh = signal(false);
  private readonly pendingEntry = signal(false);
  private readonly prefix: string;
  private suspended?: string;

  constructor(
    private readonly state: FocusReadState,
    navigating: () => boolean,
    accountType: string,
  ) {
    this.prefix = accountType + '-account';
    effect(() => {
      const refresh = this.pendingRefresh();
      if ((!refresh && !this.pendingEntry()) || navigating() || state.busy()) return;
      this.reset();
      if (state.unavailable()) return;
      if (refresh) this.restore(this.prefix + (state.confirmed() ? '-freshness-confirmation' : '-refresh'));
      else if (state.warning()) this.restore(this.prefix + '-freshness-warning', true);
    });
  }

  private restore(target: string, fromHeading = false): void {
    afterNextRender(
      () => {
        const active = this.document.activeElement;
        if (active === this.document.body || (fromHeading && active?.id === this.prefix + '-heading')) {
          this.document.getElementById(target)?.focus();
        }
      },
      { injector: this.injector },
    );
  }

  track(): void {
    this.pendingEntry.set(false);
    this.pendingRefresh.set(true);
  }

  reset(): void {
    this.pendingEntry.set(false);
    this.pendingRefresh.set(false);
  }

  suspend(): void {
    this.reset();
    this.suspended = this.document.activeElement?.id;
  }

  resume(): void {
    if (this.suspended === this.prefix + '-heading') this.restoreHeading();
    else if (this.suspended) this.restore(this.suspended);
    this.suspended = undefined;
  }

  restoreHeading(): void {
    afterNextRender(
      () => {
        const active = this.document.activeElement;
        if (active === this.document.body || active?.id === this.prefix + '-heading') {
          this.document
            .getElementById(this.prefix + (this.state.warning() ? '-freshness-warning' : '-heading'))
            ?.focus();
        }
        this.pendingEntry.set(this.state.busy() && this.document.activeElement?.id === this.prefix + '-heading');
      },
      { injector: this.injector },
    );
  }
}
