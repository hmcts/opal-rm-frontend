import type { CasesMinorCreditorAccountContext } from './interfaces/cases-minor-creditor-account-context.interface';
import { casesUnavailableCountryMessage } from '../../utils/cases-unavailable-country-message';
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  DestroyRef,
  EventEmitter,
  Input,
  OnInit,
  Output,
  inject,
} from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AbstractFormBaseComponent } from '@hmcts/opal-frontend-common/components/abstract/abstract-form-base';
import type { IAlphagovAccessibleAutocompleteItem } from '@hmcts/opal-frontend-common/components/alphagov/alphagov-accessible-autocomplete/interfaces';
import { GovukCancelLinkComponent } from '@hmcts/opal-frontend-common/components/govuk/govuk-cancel-link';
import { GovukErrorSummaryComponent } from '@hmcts/opal-frontend-common/components/govuk/govuk-error-summary';
import { GovukRadiosItemComponent } from '@hmcts/opal-frontend-common/components/govuk/govuk-radio';
import type { IGovUkSelectOptions } from '@hmcts/opal-frontend-common/components/govuk/govuk-select/interfaces';
import { GovukTextInputComponent } from '@hmcts/opal-frontend-common/components/govuk/govuk-text-input';
import { AutocompleteActionsDirective } from '../../directives/autocomplete-actions.directive';
import { CasesAddressComponent } from '../cases-address/cases-address.component';
import type { ICasesAddressFieldNames } from '../cases-address/interfaces/cases-address-field-names.interface';
import { CasesBankDetailsComponent } from '../cases-bank-details/cases-bank-details.component';
import type { ICasesBankDetailsFieldNames } from '../cases-bank-details/interfaces/cases-bank-details-field-names.interface';
import { CASES_APPLICANT_BANK_OPTIONS } from '../../constants/cases-applicant-bank-options.constant';
import { CASES_APPLICANT_BANK_TYPES } from '../../constants/cases-applicant-bank-types.constant';
import { CASES_MINOR_CREDITOR_FIELD_ERRORS } from './constants/cases-minor-creditor-field-errors.constant';
import { CASES_MINOR_CREDITOR_FIELD_NAMES as F } from './constants/cases-minor-creditor-field-names.constant';
import type { ICasesMinorCreditorFormData } from './interfaces/cases-minor-creditor-form-data.interface';
import type { ICasesMinorCreditorForm } from './interfaces/cases-minor-creditor-form.interface';
import {
  applyMinorCreditorBranches,
  createMinorCreditorForm,
  type CasesMinorCreditorFormGroup,
} from './utils/cases-minor-creditor-form';

@Component({
  selector: 'app-cases-create-casefile-minor-creditor-details-form',
  imports: [
    ReactiveFormsModule,
    GovukCancelLinkComponent,
    GovukErrorSummaryComponent,
    GovukRadiosItemComponent,
    GovukTextInputComponent,
    AutocompleteActionsDirective,
    CasesAddressComponent,
    CasesBankDetailsComponent,
  ],
  templateUrl: './cases-minor-creditor-details-form.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CasesMinorCreditorDetailsFormComponent extends AbstractFormBaseComponent implements OnInit {
  private readonly changeDetector = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);
  private entrySnapshot!: (string | number | null)[];

  protected override fieldErrors = CASES_MINOR_CREDITOR_FIELD_ERRORS;
  @Output() protected override formSubmit = new EventEmitter<ICasesMinorCreditorForm>();
  // eslint-disable-next-line @angular-eslint/no-output-native
  @Output() public readonly cancel = new EventEmitter<void>();

  @Input() public context?: CasesMinorCreditorAccountContext;
  @Input() public pending = false;
  @Input({ required: true }) public initialFormData!: ICasesMinorCreditorFormData;
  @Input({ required: true }) public countryAutocompleteItems!: IAlphagovAccessibleAutocompleteItem[];
  @Input({ required: true }) public countrySelectOptions!: IGovUkSelectOptions[];

  public override form!: CasesMinorCreditorFormGroup;
  public readonly fieldNames = F;
  public readonly identityOptions = [
    {
      value: 'individual',
      label: 'Individual',
      conditionalId: 'create_casefile_minor_creditor_individual',
      fields: [
        { name: F.title, label: 'Title' },
        { name: F.firstNames, label: 'First names' },
        { name: F.lastName, label: 'Last name' },
      ],
    },
    {
      value: 'organisation',
      label: 'Organisation',
      conditionalId: 'create_casefile_minor_creditor_organisation',
      fields: [{ name: F.organisationName, label: 'Organisation name' }],
    },
  ] as const;
  public readonly addressFieldNames: ICasesAddressFieldNames = {
    addressLine1: F.addressLine1,
    addressLine2: F.addressLine2,
    addressLine3: F.addressLine3,
    addressLine4: F.addressLine4,
    addressLine5: F.addressLine5,
    postalOrZipCode: F.postalOrZipCode,
    countryId: F.countryId,
  };
  public readonly bankFieldNames: ICasesBankDetailsFieldNames = {
    bankType: F.bankType,
    ukNameOnAccount: F.ukNameOnAccount,
    ukSortCode: F.ukSortCode,
    ukAccountNumber: F.ukAccountNumber,
    ukPaymentReference: F.ukPaymentReference,
    nonUkNameOnAccount: F.nonUkNameOnAccount,
    nonUkAccountNumber: F.nonUkAccountNumber,
    nonUkPaymentReference: F.nonUkPaymentReference,
    nonUkBicSwiftCode: F.nonUkBicSwiftCode,
    nonUkIban: F.nonUkIban,
    nonUkBankName: F.nonUkBankName,
    nonUkBranchSortCode: F.nonUkBranchSortCode,
  };
  public readonly bankOptions = CASES_APPLICANT_BANK_OPTIONS;
  public readonly bankTypes = CASES_APPLICANT_BANK_TYPES;
  public readonly ukBankConditionalId = 'create_casefile_minor_creditor_uk_bank';
  public readonly nonUkBankConditionalId = 'create_casefile_minor_creditor_non_uk_bank';
  public readonly bankLayout = {
    headingMode: 'fieldset',
    nonUkFieldOrder: [
      'nonUkNameOnAccount',
      'nonUkAccountNumber',
      'nonUkPaymentReference',
      'nonUkBicSwiftCode',
      'nonUkIban',
      'nonUkBankName',
      'nonUkBranchSortCode',
    ],
  } as const;

  public get countryHint(): string {
    return casesUnavailableCountryMessage(this.context?.unavailableCountry, this.form.controls[F.countryId].value);
  }

  public get readOnlyBankType(): string | undefined {
    const banking = this.context?.banking;
    return banking && banking.access !== 'editable' ? banking.label : undefined;
  }

  private snapshot(): (string | number | null)[] {
    const data = this.form.getRawValue();
    return Object.values(F).map((key) => {
      if (this.form.controls[key].disabled) return null;
      const value = data[key];
      if (!this.form.valid) return value;
      if (key === F.countryId) return Number(value);
      const text = String(value ?? '').trim();
      return key === F.ukSortCode ? text.replaceAll('-', '') : text || null;
    });
  }

  private applyBranches(): void {
    applyMinorCreditorBranches(this.form, (names) => this.clearBranchErrors(names), this.context, this.initialFormData);
  }

  private clearBranchErrors(names: readonly string[]): void {
    const summaryWasShown = this.formErrorSummaryMessage.length > 0;
    if (summaryWasShown) this.handleErrorMessages();
    names.forEach((name) => (this.formControlErrorMessages[name] = null));
    Object.entries(this.form.controls)
      .filter(([, control]) => control.disabled)
      .forEach(([name]) => (this.formControlErrorMessages[name] = null));
  }

  protected override hasUnsavedChanges(): boolean {
    const current = this.snapshot();
    return current.some((value, index) => value !== this.entrySnapshot[index]);
  }

  public acceptSavedData(data: ICasesMinorCreditorFormData): void {
    this.form.patchValue(data, { emitEvent: false });
    this.applyBranches();
    this.entrySnapshot = this.snapshot();
    this.form.markAsPristine();
    this.formSubmitted = false;
    this.unsavedChanges.emit(false);
  }

  public override handleFormSubmit(event: SubmitEvent): void {
    event.preventDefault();
    if (this.pending) return;
    this.handleErrorMessages();
    if (!this.form.valid) {
      super.handleFormSubmit(event);
      this.formSubmitted = false;
      return;
    }

    this.formSubmitted = true;
    this.unsavedChanges.emit(this.hasUnsavedChanges());
    this.formSubmit.emit({ formData: this.form.getRawValue(), nestedFlow: false });
    this.formSubmitted = false;
  }

  public override ngOnInit(): void {
    this.form = createMinorCreditorForm(this.countryAutocompleteItems, this.context);
    if (this.context) {
      this.fieldErrors = {
        ...this.fieldErrors,
        [F.addressLine1]: {
          ...this.fieldErrors[F.addressLine1],
          maxlength: { message: 'Address line 1 must be 35 characters or fewer', priority: 3 },
        },
      };
    }
    this.setInitialErrorMessages();
    this.form.patchValue(this.initialFormData, { emitEvent: false });
    this.applyBranches();
    this.entrySnapshot = this.snapshot();
    this.form.markAsPristine();

    this.form.controls[F.creditorType].valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.applyBranches());
    this.form.controls[F.bankType].valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.applyBranches());

    if (this.context?.unavailableCountry) {
      this.form.controls[F.countryId].valueChanges
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe(() => this.changeDetector.markForCheck());
    }
    super.ngOnInit();
  }
}
