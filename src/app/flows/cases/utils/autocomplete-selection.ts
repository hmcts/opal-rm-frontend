import { DestroyRef, ElementRef, inject, Renderer2 } from '@angular/core';

/** Read the active option before the autocomplete closes its menu. */
export function captureAutocompleteSelection(handle: (event: MouseEvent | KeyboardEvent) => void): void {
  const host = inject(ElementRef<HTMLElement>).nativeElement;
  const renderer = inject(Renderer2);
  const destroyRef = inject(DestroyRef);
  for (const name of ['keydown', 'click']) {
    destroyRef.onDestroy(renderer.listen(host, name, handle, { capture: true }));
  }
}

export function isAutocompleteSelection(event: MouseEvent | KeyboardEvent, field: string): boolean {
  const target = event.target;
  if (!(target instanceof Element)) return false;
  const keyboard = event instanceof KeyboardEvent;
  const activeId = keyboard && event.key === 'Enter' ? target.getAttribute('aria-activedescendant') : null;
  const option = target.closest('[role="option"]') ?? (activeId && target.ownerDocument.getElementById(activeId));
  return (
    !!option &&
    option.id.startsWith(`${field}-autocomplete__option--`) &&
    option.getAttribute('aria-disabled') !== 'true' &&
    (event.type === 'click' || (keyboard && ['Enter', ' '].includes(event.key)))
  );
}
