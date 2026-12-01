import {
  afterNextRender,
  DestroyRef,
  Directive,
  ElementRef,
  inject,
  input,
  Renderer2,
  type Signal,
} from '@angular/core';

@Directive({
  selector: '[appAccountDetailsUnavailable]',
  host: { '[attr.inert]': "appAccountDetailsUnavailable()() ? '' : null" },
})
export class AccountDetailsUnavailableDirective {
  readonly appAccountDetailsUnavailable = input.required<Signal<boolean>>();

  constructor() {
    const host = inject(ElementRef<HTMLElement>).nativeElement;
    const renderer = inject(Renderer2);
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      // A click can reach an existing RouterLink before Angular applies inert.
      destroyRef.onDestroy(
        renderer.listen(
          host,
          'click',
          (event: MouseEvent) => {
            if (!this.appAccountDetailsUnavailable()()) return;
            event.preventDefault();
            event.stopPropagation();
          },
          { capture: true },
        ),
      );
    });
  }
}
