import type { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

export interface ICasesCountryOption {
  value: string | number;
  active?: boolean;
}

export const createCasesCountrySelectionValidator =
  (options: readonly ICasesCountryOption[]): ValidatorFn =>
  (control: AbstractControl): ValidationErrors | null => {
    const selected = control.value;
    return selected !== null &&
      selected !== '' &&
      options.some((option) => option.active !== false && String(option.value) === String(selected))
      ? null
      : { required: true };
  };
