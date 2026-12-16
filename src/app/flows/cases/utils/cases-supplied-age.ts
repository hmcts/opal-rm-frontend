import { type DestroyRef, signal, type Signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import type { FormControl } from '@angular/forms';
export function connectCasesSuppliedAge(
  control: FormControl<string | null>,
  loadedDate: string | null,
  age: number | null,
  destroyRef: DestroyRef,
): Signal<number | null> {
  const result = signal<number | null>(null);
  const normalise = (value: string | null) => value?.split('/').map(Number).join('/');
  const update = () =>
    result.set(control.valid && !!control.value && normalise(control.value) === normalise(loadedDate) ? age : null);
  update();
  control.valueChanges.pipe(takeUntilDestroyed(destroyRef)).subscribe(update);
  return result.asReadonly();
}
