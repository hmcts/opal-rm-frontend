import { DestroyRef, Directive, ElementRef, inject, input, Renderer2 } from '@angular/core';

@Directive({ selector: '[appAutocompleteActions]' })
export class AutocompleteActionsDirective {
  public readonly appAutocompleteActions = input.required<boolean>();

  public constructor() {
    const group = inject(ElementRef<HTMLElement>).nativeElement;
    const renderer = inject(Renderer2);
    const destroyRef = inject(DestroyRef);
    const onAction = (event: MouseEvent) => {
      if (!this.appAutocompleteActions()) return;
      const chooser = group.ownerDocument.activeElement?.closest('opal-lib-alphagov-accessible-autocomplete');
      if (!chooser || chooser.closest('form') !== group.closest('form')) return;
      const action = (event.target as Element).closest<HTMLElement>('button, a');
      if (!action) return;

      // Keep the list open through mouse-up. Blur commits the choice before Save or Cancel runs.
      if (event.type === 'mousedown') event.preventDefault();
      else action.focus({ preventScroll: true });
    };
    for (const name of ['mousedown', 'click']) {
      destroyRef.onDestroy(renderer.listen(group, name, onAction, { capture: true }));
    }
  }
}
