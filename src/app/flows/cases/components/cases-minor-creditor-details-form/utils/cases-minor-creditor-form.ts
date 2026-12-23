import type { CasesMinorCreditorAccountContext } from '../interfaces/cases-minor-creditor-account-context.interface';
import { casesApplicantNonUkAccountNumberValidator } from '../../../validators/cases-applicant-bank.validator';
import {
  FormControl,
  FormGroup,
  Validators,
  type AbstractControl,
  type ValidationErrors,
  type ValidatorFn,
} from '@angular/forms';
import { createCasesCountrySelectionValidator } from '../../../validators/cases-country-selection.validator';
import { maxCodePointLengthValidator } from '../../../validators/cases-max-code-point-length.validator';
import { CASES_MINOR_CREDITOR_FIELD_NAMES as F } from '../constants/cases-minor-creditor-field-names.constant';
import type { ICasesMinorCreditorFormData } from '../interfaces/cases-minor-creditor-form-data.interface';

export type CasesMinorCreditorFormControls = {
  [K in keyof ICasesMinorCreditorFormData]: FormControl<ICasesMinorCreditorFormData[K]>;
};

export type CasesMinorCreditorFormGroup = FormGroup<CasesMinorCreditorFormControls>;

type MinorCreditorControlName = keyof ICasesMinorCreditorFormData;
type Branch = readonly { name: MinorCreditorControlName; validators: readonly ValidatorFn[] }[];

const trimRequiredValidator: ValidatorFn = (control: AbstractControl): ValidationErrors | null =>
  typeof control.value === 'string' && control.value.trim() ? null : { required: true };

const selectionValidator =
  (allowed: readonly string[]): ValidatorFn =>
  (control: AbstractControl) => {
    if (control.value === null || control.value === '') return { required: true };
    return allowed.includes(control.value) ? null : { invalidSelection: true };
  };

const requiredText = (maxLength: number): readonly ValidatorFn[] => [
  trimRequiredValidator,
  Validators.maxLength(maxLength),
];
const optionalText = (maxLength: number): readonly ValidatorFn[] => [Validators.maxLength(maxLength)];

export const minorCreditorSortCodeValidator: ValidatorFn = (control) => {
  const value = String(control.value ?? '').trim();
  if (!value) return null;
  if (!/^[0-9-]+$/.test(value)) return { sortCodeFormat: true };
  if (value.replaceAll('-', '').length !== 6) return { sortCodeLength: true };
  return /^(?:\d{6}|\d{2}-\d{2}-\d{2})$/.test(value) ? null : { sortCodeFormat: true };
};

// Applicant-linked accounts can already have longer names. Only the exact saved value is exempt.
function requiredName(original?: string | null): readonly ValidatorFn[] {
  const length = Validators.maxLength(40);
  return [trimRequiredValidator, (control) => (control.value === original ? null : length(control))];
}

const UK_BRANCH: Branch = [
  { name: F.ukNameOnAccount, validators: requiredText(18) },
  { name: F.ukSortCode, validators: [trimRequiredValidator, minorCreditorSortCodeValidator] },
  { name: F.ukAccountNumber, validators: [trimRequiredValidator, Validators.pattern(/^\d{6,8}$/)] },
  { name: F.ukPaymentReference, validators: requiredText(18) },
];
function nonUkAccountNumber(original: string | null): ValidatorFn {
  const numeric = casesApplicantNonUkAccountNumberValidator(original);
  const length = Validators.maxLength(20);
  return (control) => {
    if (control.value === original) return null;
    return numeric(control) ? { pattern: true } : length(control);
  };
}

function nonUkBranch(context?: CasesMinorCreditorAccountContext): Branch {
  const banking = context?.banking;
  const validators =
    banking?.access === 'editable'
      ? [nonUkAccountNumber(banking.originalNonUkNumber)]
      : [Validators.pattern(/^\d{1,20}$/), Validators.maxLength(20)];
  return [
    { name: F.nonUkNameOnAccount, validators: requiredText(18) },
    { name: F.nonUkAccountNumber, validators },
    { name: F.nonUkPaymentReference, validators: requiredText(18) },
    { name: F.nonUkBicSwiftCode, validators: [Validators.pattern(/^[A-Za-z0-9]{8,11}$/)] },
    { name: F.nonUkIban, validators: [Validators.pattern(/^[A-Za-z0-9]{1,34}$/)] },
    { name: F.nonUkBankName, validators: [maxCodePointLengthValidator(100)] },
    { name: F.nonUkBranchSortCode, validators: [Validators.pattern(/^\d+$/), Validators.maxLength(12)] },
  ];
}

const disabledControl = <T>(): FormControl<T | null> => new FormControl<T | null>({ value: null, disabled: true });

export const createMinorCreditorForm = (
  countryOptions: readonly { value: string | number }[],
  context?: CasesMinorCreditorAccountContext,
): CasesMinorCreditorFormGroup =>
  new FormGroup<CasesMinorCreditorFormControls>({
    [F.creditorType]: new FormControl<'individual' | 'organisation' | null>(
      null,
      selectionValidator(['individual', 'organisation']),
    ),
    [F.title]: disabledControl<string>(),
    [F.firstNames]: disabledControl<string>(),
    [F.lastName]: disabledControl<string>(),
    [F.organisationName]: disabledControl<string>(),
    [F.addressLine1]: new FormControl<string | null>(
      null,
      context ? [trimRequiredValidator, maxCodePointLengthValidator(35)] : [...requiredText(40)],
    ),
    [F.addressLine2]: new FormControl<string | null>(null, Validators.maxLength(30)),
    [F.addressLine3]: new FormControl<string | null>(null, Validators.maxLength(30)),
    [F.addressLine4]: new FormControl<string | null>(null, Validators.maxLength(30)),
    [F.addressLine5]: new FormControl<string | null>(null, Validators.maxLength(30)),
    [F.postalOrZipCode]: new FormControl<string | null>(null, Validators.maxLength(10)),
    [F.countryId]: new FormControl<number | string | null>(null, createCasesCountrySelectionValidator(countryOptions)),
    [F.bankType]: new FormControl<'uk' | 'non-uk' | 'none' | null>(
      { value: null, disabled: !!context && context.banking.access !== 'editable' },
      selectionValidator(['uk', 'non-uk', 'none']),
    ),
    [F.ukNameOnAccount]: disabledControl<string>(),
    [F.ukSortCode]: disabledControl<string>(),
    [F.ukAccountNumber]: disabledControl<string>(),
    [F.ukPaymentReference]: disabledControl<string>(),
    [F.nonUkNameOnAccount]: disabledControl<string>(),
    [F.nonUkAccountNumber]: disabledControl<string>(),
    [F.nonUkPaymentReference]: disabledControl<string>(),
    [F.nonUkBicSwiftCode]: disabledControl<string>(),
    [F.nonUkIban]: disabledControl<string>(),
    [F.nonUkBankName]: disabledControl<string>(),
    [F.nonUkBranchSortCode]: disabledControl<string>(),
  });

const applyBranch = (
  form: CasesMinorCreditorFormGroup,
  branch: Branch,
  active: boolean,
  clearErrors: (names: readonly string[]) => void,
  retainDraft = false,
): void => {
  for (const { name, validators } of branch) {
    const control = form.controls[name];
    if (active) {
      control.setValidators([...validators]);
      control.enable({ emitEvent: false });
    } else {
      if (!retainDraft) control.reset(null, { emitEvent: false });
      control.clearValidators();
      control.setErrors(null);
      control.disable({ emitEvent: false });
    }
    control.updateValueAndValidity({ emitEvent: false });
  }
  if (!active) clearErrors(branch.map(({ name }) => name));
};

export const applyMinorCreditorBranches = (
  form: CasesMinorCreditorFormGroup,
  clearErrors: (names: readonly string[]) => void,
  context?: CasesMinorCreditorAccountContext,
  initial?: ICasesMinorCreditorFormData,
): void => {
  const creditorType = form.controls[F.creditorType].value;
  const bankType = form.controls[F.bankType].enabled ? form.controls[F.bankType].value : null;
  const originalType = context && initial?.[F.creditorType];
  const original = originalType === creditorType ? initial : undefined;
  const individual: Branch = [
    { name: F.title, validators: optionalText(20) },
    { name: F.firstNames, validators: requiredName(original?.[F.firstNames]) },
    { name: F.lastName, validators: requiredName(original?.[F.lastName]) },
  ];
  const organisation: Branch = [{ name: F.organisationName, validators: requiredName(original?.[F.organisationName]) }];
  // Keep the original identity for correction after a rejected conversion. The PATCH only maps the active identity.
  applyBranch(form, individual, creditorType === 'individual', clearErrors, originalType === 'individual');
  applyBranch(form, organisation, creditorType === 'organisation', clearErrors, originalType === 'organisation');
  applyBranch(form, UK_BRANCH, bankType === 'uk', clearErrors);
  applyBranch(form, nonUkBranch(context), bankType === 'non-uk', clearErrors);
  form.updateValueAndValidity({ emitEvent: false });
};
