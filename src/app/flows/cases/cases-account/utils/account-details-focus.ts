import { afterNextRender, DOCUMENT, effect, inject, Injector, signal } from '@angular/core';

type ReadKind = 'header' | 'summary';
type FocusIntent = 'refresh' | ReadKind;

interface FocusReadState {
  busy(): boolean;
  confirmed(): boolean;
  unavailable(): boolean;
  header(): { loading: boolean; error: unknown };
  summary(): { loading: boolean; error: unknown };
}

/** Created by each account page so pending focus follows the lifetime of its store. */
export class AccountDetailsFocus {
  private readonly document = inject(DOCUMENT);
  private readonly injector = inject(Injector);
  private readonly intent = signal<FocusIntent | null>(null);
  private readonly heading: string;
  private suspended?: string;

  constructor(state: FocusReadState, navigating: () => boolean, accountType: string) {
    const prefix = accountType + '-account';
    this.heading = prefix + '-heading';
    afterNextRender(() => this.document.getElementById(this.heading)?.focus());

    effect(() => {
      const intent = this.intent();
      if (!intent || navigating() || (intent === 'refresh' ? state.busy() : state[intent]().loading)) return;
      this.reset();
      if (state.unavailable()) return;

      let target = this.heading;
      if (intent === 'refresh') {
        target = prefix + (state.confirmed() ? '-freshness-confirmation' : '-refresh');
      } else if (state[intent]().error) {
        target = prefix + '-retry-' + intent;
      } else if (intent === 'summary') {
        target = accountType + '-card-heading';
      }
      this.restore(target);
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

  track(intent: FocusIntent): void {
    this.intent.set(intent);
  }

  reset(): void {
    this.intent.set(null);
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
    this.restore(this.heading);
  }
}
