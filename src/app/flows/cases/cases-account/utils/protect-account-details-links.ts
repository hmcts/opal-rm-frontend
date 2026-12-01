import { afterNextRender, DestroyRef, ElementRef, inject, Renderer2, type Signal } from '@angular/core';

/** Block an existing link before it can supersede the shared interceptor's terminal redirect. */
export function protectAccountDetailsLinks(unavailable: Signal<boolean>): void {
  const host = inject(ElementRef<HTMLElement>).nativeElement;
  const renderer = inject(Renderer2);
  const destroyRef = inject(DestroyRef);
  afterNextRender(() => {
    destroyRef.onDestroy(
      renderer.listen(
        host,
        'click',
        (event: MouseEvent) => {
          if (!unavailable()) return;
          event.preventDefault();
          event.stopPropagation();
        },
        { capture: true },
      ),
    );
  });
}
