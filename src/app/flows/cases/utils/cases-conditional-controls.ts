import { AbstractControl, type ValidatorFn, Validators } from '@angular/forms';

export interface ICasesConditionalControlsConfig {
  controls: readonly AbstractControl[];
  requiredTextControls: ReadonlySet<AbstractControl>;
  requiredCountryControls: ReadonlySet<AbstractControl>;
  requiredTextValidator: ValidatorFn;
}

const updateConditionalValidators = (
  config: ICasesConditionalControlsConfig,
  control: AbstractControl,
  operation: 'add' | 'remove',
): void => {
  if (config.requiredTextControls.has(control)) {
    control[operation === 'add' ? 'addValidators' : 'removeValidators'](config.requiredTextValidator);
  }
  if (config.requiredCountryControls.has(control)) {
    control[operation === 'add' ? 'addValidators' : 'removeValidators'](Validators.required);
  }
};

const activateConditionalControl = (config: ICasesConditionalControlsConfig, control: AbstractControl): void => {
  control.enable({ emitEvent: false });
  updateConditionalValidators(config, control, 'add');
  control.updateValueAndValidity({ emitEvent: false });
};

const deactivateConditionalControl = (config: ICasesConditionalControlsConfig, control: AbstractControl): void => {
  control.reset(null, { emitEvent: false });
  updateConditionalValidators(config, control, 'remove');
  control.setErrors(null, { emitEvent: false });
  control.disable({ emitEvent: false });
  control.updateValueAndValidity({ emitEvent: false });
};

export const updateCasesConditionalControls = (config: ICasesConditionalControlsConfig, selected: boolean): void => {
  for (const control of config.controls) {
    if (selected) {
      activateConditionalControl(config, control);
    } else {
      deactivateConditionalControl(config, control);
    }
  }
};
