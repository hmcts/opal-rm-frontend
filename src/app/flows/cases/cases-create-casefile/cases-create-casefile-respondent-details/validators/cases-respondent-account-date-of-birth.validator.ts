import type { ValidatorFn } from '@angular/forms';

/** Account amendment permits today's date; creation retains its past-only rule. */
export const casesRespondentAccountDateOfBirthValidator: ValidatorFn = (control) => {
  if (!control.value) return null;
  const [day, month, year] = String(control.value).split('/').map(Number);
  const date = new Date(year, month - 1, day);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return date > today ? { invalidDateOfBirth: { value: control.value } } : null;
};
