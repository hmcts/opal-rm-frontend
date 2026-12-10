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
  private readonly prefix: string;
  private suspended?: string;

  constructor(
    private readonly state: FocusReadState,
    navigating: () => boolean,
    accountType: string,
  ) {
    this.prefix = accountType + '-account';
    effect(() => {
      if (!this.pendingRefresh() || navigating() || state.busy()) return;
      this.reset();
      if (state.unavailable()) return;
      this.restore(this.prefix + (state.confirmed() ? '-freshness-confirmation' : '-refresh'));
    });
  }

  private restore(target: string): void {
    afterNextRender(
      () => {
        if (this.document.activeElement === this.document.body) this.document.getElementById(target)?.focus();
      },
      { injector: this.injector },
    );
  }

  track(): void {
    this.pendingRefresh.set(true);
  }

  reset(): void {
    this.pendingRefresh.set(false);
  }

  suspend(): void {
    this.reset();
    this.suspended = this.document.activeElement?.id;
  }

  resume(): void {
    if (this.suspended) this.restore(this.suspended);
    this.suspended = undefined;
  }

  restoreHeading(): void {
    this.restore(this.prefix + (this.state.warning() ? '-freshness-warning' : '-heading'));
  }
}
