import type { FormControl, ValidatorFn } from '@angular/forms';
import type { Observable } from 'rxjs';
import { takeUntil } from 'rxjs';
import type { ICasesBankDetailsFieldNames } from '../components/cases-bank-details/interfaces/cases-bank-details-field-names.interface';
import { CASES_APPLICANT_BANK_TYPES } from '../constants/cases-applicant-bank-types.constant';
import type { CasesApplicantBankType } from '../types/cases-applicant-bank-type.type';
import {
  casesApplicantBicSwiftValidator,
  casesApplicantBranchSortCodeValidator,
  casesApplicantIbanValidator,
  casesApplicantInternationalIdentifierRequiredValidator,
  casesApplicantUkAccountNumberValidator,
  casesApplicantUkSortCodeValidator,
} from '../validators/cases-applicant-bank.validator';
import { maxCodePointLengthValidator } from '../validators/cases-max-code-point-length.validator';
import type { ICasesApplicantBankControls } from './cases-form-control-builders';

type CasesCreateCasefileApplicantNonUkBankFieldName = keyof Pick<
  ICasesBankDetailsFieldNames,
  | 'nonUkNameOnAccount'
  | 'nonUkAccountNumber'
  | 'nonUkPaymentReference'
  | 'nonUkBicSwiftCode'
  | 'nonUkIban'
  | 'nonUkBankName'
  | 'nonUkBranchSortCode'
>;

type CasesCreateCasefileApplicantNonUkBankFieldOrder = readonly [
  CasesCreateCasefileApplicantNonUkBankFieldName,
  CasesCreateCasefileApplicantNonUkBankFieldName,
  CasesCreateCasefileApplicantNonUkBankFieldName,
  CasesCreateCasefileApplicantNonUkBankFieldName,
  CasesCreateCasefileApplicantNonUkBankFieldName,
  CasesCreateCasefileApplicantNonUkBankFieldName,
  CasesCreateCasefileApplicantNonUkBankFieldName,
];

export interface ICasesApplicantBankBranchControllerConfig {
  internationalIdentifiers?: 'require-one' | 'optional';
  controls: ICasesApplicantBankControls;
  fieldNames: ICasesBankDetailsFieldNames;
  nonUkFieldOrder: CasesCreateCasefileApplicantNonUkBankFieldOrder;
  requiredTextValidator: ValidatorFn;
  clearErrors: (fieldNames: readonly string[]) => void;
  destroy$: Observable<void>;
}

export interface ICasesApplicantBankBranchController {
  applySelection: (selection: CasesApplicantBankType | null) => void;
  connect: () => void;
}

interface IBankBranchControl {
  control: FormControl<string | null>;
  fieldName: string;
  validators: ValidatorFn | ValidatorFn[] | null;
}

const resetAndDisableBranch = (
  config: ICasesApplicantBankBranchControllerConfig,
  branch: readonly IBankBranchControl[],
): void => {
  for (const { control } of branch) {
    control.reset(null, { emitEvent: false });
    control.clearValidators();
    control.setErrors(null);
    control.disable({ emitEvent: false });
    control.updateValueAndValidity({ emitEvent: false });
  }
  config.clearErrors(branch.map(({ fieldName }) => fieldName));
};

const enableBranch = (branch: readonly IBankBranchControl[]): void => {
  for (const { control, validators } of branch) {
    control.setValidators(validators);
    control.enable({ emitEvent: false });
    control.updateValueAndValidity({ emitEvent: false });
  }
};

export const createCasesApplicantBankBranchController = (
  config: ICasesApplicantBankBranchControllerConfig,
): ICasesApplicantBankBranchController => {
  const { controls, fieldNames, requiredTextValidator } = config;
  const nonUkAccountNumberValidator = controls.nonUkBankAccountNumber.validator;
  const ukBranch: readonly IBankBranchControl[] = [
    {
      control: controls.ukBankNameOnAccount,
      fieldName: fieldNames.ukNameOnAccount,
      validators: [requiredTextValidator, maxCodePointLengthValidator(18)],
    },
    {
      control: controls.ukBankSortCode,
      fieldName: fieldNames.ukSortCode,
      validators: [requiredTextValidator, casesApplicantUkSortCodeValidator],
    },
    {
      control: controls.ukBankAccountNumber,
      fieldName: fieldNames.ukAccountNumber,
      validators: [requiredTextValidator, casesApplicantUkAccountNumberValidator],
    },
    {
      control: controls.ukBankPaymentReference,
      fieldName: fieldNames.ukPaymentReference,
      validators: [requiredTextValidator, maxCodePointLengthValidator(18)],
    },
  ];
  const nonUkBranchByFieldName: Record<CasesCreateCasefileApplicantNonUkBankFieldName, IBankBranchControl> = {
    nonUkNameOnAccount: {
      control: controls.nonUkBankNameOnAccount,
      fieldName: fieldNames.nonUkNameOnAccount,
      validators: [requiredTextValidator, maxCodePointLengthValidator(18)],
    },
    nonUkAccountNumber: {
      control: controls.nonUkBankAccountNumber,
      fieldName: fieldNames.nonUkAccountNumber,
      validators: nonUkAccountNumberValidator,
    },
    nonUkPaymentReference: {
      control: controls.nonUkBankPaymentReference,
      fieldName: fieldNames.nonUkPaymentReference,
      validators: [requiredTextValidator, maxCodePointLengthValidator(18)],
    },
    nonUkBicSwiftCode: {
      control: controls.nonUkBankBicSwiftCode,
      fieldName: fieldNames.nonUkBicSwiftCode,
      validators: [
        casesApplicantBicSwiftValidator,
        ...(config.internationalIdentifiers === 'optional'
          ? []
          : [casesApplicantInternationalIdentifierRequiredValidator(controls.nonUkBankIban)]),
      ],
    },
    nonUkIban: {
      control: controls.nonUkBankIban,
      fieldName: fieldNames.nonUkIban,
      validators: [casesApplicantIbanValidator],
    },
    nonUkBankName: {
      control: controls.nonUkBankName,
      fieldName: fieldNames.nonUkBankName,
      validators: [maxCodePointLengthValidator(100)],
    },
    nonUkBranchSortCode: {
      control: controls.nonUkBankBranchSortCode,
      fieldName: fieldNames.nonUkBranchSortCode,
      validators: [casesApplicantBranchSortCodeValidator],
    },
  };
  const nonUkBranch = config.nonUkFieldOrder.map((fieldName) => nonUkBranchByFieldName[fieldName]);
  let connected = false;

  const applySelection = (selection: CasesApplicantBankType | null): void => {
    if (selection !== CASES_APPLICANT_BANK_TYPES.UK) {
      resetAndDisableBranch(config, ukBranch);
    }
    if (selection !== CASES_APPLICANT_BANK_TYPES.NON_UK) {
      resetAndDisableBranch(config, nonUkBranch);
    }

    if (selection === CASES_APPLICANT_BANK_TYPES.UK) {
      enableBranch(ukBranch);
    } else if (selection === CASES_APPLICANT_BANK_TYPES.NON_UK) {
      enableBranch(nonUkBranch);
    }
  };

  const connect = (): void => {
    if (connected) {
      return;
    }
    connected = true;

    controls.bankType.valueChanges.pipe(takeUntil(config.destroy$)).subscribe(applySelection);
    controls.nonUkBankIban.valueChanges.pipe(takeUntil(config.destroy$)).subscribe(() => {
      controls.nonUkBankBicSwiftCode.updateValueAndValidity({ emitEvent: false });
    });
  };

  return { applySelection, connect };
};
