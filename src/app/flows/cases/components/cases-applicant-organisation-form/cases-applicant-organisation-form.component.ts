import { casesAccountFormSnapshot } from '../../utils/cases-account-form-snapshot';
import { casesApplicantAccountFieldErrors } from '../../utils/cases-applicant-account-field-errors';
import { casesApplicantNonUkAccountNumberValidator } from '../../validators/cases-applicant-bank.validator';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  EventEmitter,
  input,
  Input,
  OnDestroy,
  OnInit,
  Output,
} from '@angular/core';
import type { CasesApplicantFormContext } from '../../types/cases-applicant-form-context.type';
import { casesUnavailableCountryMessage } from '../../utils/cases-unavailable-country-message';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { AbstractFormBaseComponent } from '@hmcts/opal-frontend-common/components/abstract/abstract-form-base';
import type { IAlphagovAccessibleAutocompleteItem } from '@hmcts/opal-frontend-common/components/alphagov/alphagov-accessible-autocomplete/interfaces';
import { GovukCancelLinkComponent } from '@hmcts/opal-frontend-common/components/govuk/govuk-cancel-link';
import { GovukErrorSummaryComponent } from '@hmcts/opal-frontend-common/components/govuk/govuk-error-summary';
import { GovukTextInputComponent } from '@hmcts/opal-frontend-common/components/govuk/govuk-text-input';
import { CapitalisationDirective } from '@hmcts/opal-frontend-common/directives/capitalisation';
import { ASCII_ALPHANUMERIC_PATTERN, EMAIL_ADDRESS_PATTERN } from '@hmcts/opal-frontend-common/constants';
import { optionalMaxLengthValidator } from '@hmcts/opal-frontend-common/validators/optional-max-length';
import { patternValidator } from '@hmcts/opal-frontend-common/validators/pattern-validator';
import { Subject } from 'rxjs';
import { AutocompleteActionsDirective } from '../../directives/autocomplete-actions.directive';
import { CasesAddressComponent } from '../cases-address/cases-address.component';
import type { ICasesAddressFieldNames } from '../cases-address/interfaces/cases-address-field-names.interface';
import { CasesBankDetailsComponent } from '../cases-bank-details/cases-bank-details.component';
import { mapCasesApplicantBankFieldNames } from '../../utils/cases-applicant-bank-field-names';
import { CasesContactDetailsComponent } from '../cases-contact-details/cases-contact-details.component';
import type { ICasesContactFieldNames } from '../cases-contact-details/interfaces/cases-contact-field-names.interface';
import { CASES_APPLICANT_BANK_OPTIONS } from '../../constants/cases-applicant-bank-options.constant';
import { CASES_APPLICANT_BANK_TYPES } from '../../constants/cases-applicant-bank-types.constant';
import type { CasesApplicantBankType } from '../../types/cases-applicant-bank-type.type';
import {
  createCasesApplicantBankBranchController,
  type ICasesApplicantBankBranchController,
} from '../../utils/cases-applicant-bank-branch-controller';
import {
  createCasesAddressControls,
  createCasesApplicantBankControls,
  createCasesContactControls,
  type ICasesApplicantBankControls,
} from '../../utils/cases-form-control-builders';
import { createCasesCountrySelectionValidator } from '../../validators/cases-country-selection.validator';
import { CASES_APPLICANT_ORGANISATION_FIELD_ERRORS } from './constants/cases-applicant-organisation-field-errors.constant';
import { CASES_APPLICANT_ORGANISATION_FIELD_NAMES as FIELD_NAMES } from './constants/cases-applicant-organisation-field-names.constant';
import type { ICasesApplicantOrganisationFieldErrors } from './interfaces/cases-applicant-organisation-field-errors.interface';
import type { ICasesApplicantOrganisationFormData } from './interfaces/cases-applicant-organisation-form-data.interface';
import type { ICasesApplicantOrganisationForm } from './interfaces/cases-applicant-organisation-form.interface';
import { casesApplicantOrganisationTrimRequiredValidator } from './validators/cases-applicant-organisation-trim-required.validator';

interface IApplicantOrganisationFormControls {
  create_casefile_applicant_organisation_name: FormControl<string | null>;
  create_casefile_applicant_organisation_foreign_authority_reference: FormControl<string | null>;
  create_casefile_applicant_organisation_main_email_address: FormControl<string | null>;
  create_casefile_applicant_organisation_other_email_address: FormControl<string | null>;
  create_casefile_applicant_organisation_main_telephone_number: FormControl<string | null>;
  create_casefile_applicant_organisation_other_telephone_number: FormControl<string | null>;
  create_casefile_applicant_organisation_address_line_1: FormControl<string | null>;
  create_casefile_applicant_organisation_address_line_2: FormControl<string | null>;
  create_casefile_applicant_organisation_address_line_3: FormControl<string | null>;
  create_casefile_applicant_organisation_address_line_4: FormControl<string | null>;
  create_casefile_applicant_organisation_address_line_5: FormControl<string | null>;
  create_casefile_applicant_organisation_postal_or_zip_code: FormControl<string | null>;
  create_casefile_applicant_organisation_country_id: FormControl<number | null>;
  create_casefile_applicant_organisation_bank_type: FormControl<CasesApplicantBankType | null>;
  create_casefile_applicant_organisation_uk_bank_name_on_account: FormControl<string | null>;
  create_casefile_applicant_organisation_uk_bank_sort_code: FormControl<string | null>;
  create_casefile_applicant_organisation_uk_bank_account_number: FormControl<string | null>;
  create_casefile_applicant_organisation_uk_bank_payment_reference: FormControl<string | null>;
  create_casefile_applicant_organisation_non_uk_bank_name_on_account: FormControl<string | null>;
  create_casefile_applicant_organisation_non_uk_bank_bic_swift_code: FormControl<string | null>;
  create_casefile_applicant_organisation_non_uk_bank_iban: FormControl<string | null>;
  create_casefile_applicant_organisation_non_uk_bank_payment_reference: FormControl<string | null>;
  create_casefile_applicant_organisation_non_uk_bank_name: FormControl<string | null>;
  create_casefile_applicant_organisation_non_uk_bank_branch_sort_code: FormControl<string | null>;
  create_casefile_applicant_organisation_non_uk_bank_account_number: FormControl<string | null>;
}

@Component({
  selector: 'app-cases-create-casefile-applicant-organisation-form',
  imports: [
    ReactiveFormsModule,
    GovukCancelLinkComponent,
    GovukErrorSummaryComponent,
    GovukTextInputComponent,
    CapitalisationDirective,
    CasesContactDetailsComponent,
    CasesAddressComponent,
    AutocompleteActionsDirective,
    CasesBankDetailsComponent,
  ],
  templateUrl: './cases-applicant-organisation-form.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CasesApplicantOrganisationFormComponent extends AbstractFormBaseComponent implements OnInit, OnDestroy {
  private entrySnapshot = '';
  private bankBranchController!: ICasesApplicantBankBranchController;
  private bankControls!: ICasesApplicantBankControls;
  private readonly bankBranchesDestroyed = new Subject<void>();
  protected override fieldErrors: ICasesApplicantOrganisationFieldErrors = CASES_APPLICANT_ORGANISATION_FIELD_ERRORS;
  @Output() protected override formSubmit = new EventEmitter<ICasesApplicantOrganisationForm>();
  // eslint-disable-next-line @angular-eslint/no-output-native
  @Output() public readonly cancel = new EventEmitter<void>();

  public readonly context = input<CasesApplicantFormContext>({ kind: 'creation' });
  public readonly accountContext = computed(() => {
    const context = this.context();
    return context.kind === 'account' ? context : null;
  });
  public readonly pending = input(false);
  public get mainCountryHint(): string {
    return casesUnavailableCountryMessage(
      this.accountContext()?.unavailableCountries.main,
      this.form.controls.create_casefile_applicant_organisation_country_id.value,
    );
  }
  @Input({ required: true }) public initialFormData!: ICasesApplicantOrganisationFormData;
  @Input({ required: true }) public countryAutocompleteItems!: IAlphagovAccessibleAutocompleteItem[];
  public override form!: FormGroup<IApplicantOrganisationFormControls>;
  public readonly fieldNames = FIELD_NAMES;
  public readonly contactDetailsFieldNames: ICasesContactFieldNames = {
    mainEmailAddress: FIELD_NAMES.mainEmailAddress,
    otherEmailAddress: FIELD_NAMES.otherEmailAddress,
    mainTelephoneNumber: FIELD_NAMES.mainTelephoneNumber,
    otherTelephoneNumber: FIELD_NAMES.otherTelephoneNumber,
  };
  public readonly addressFieldNames: ICasesAddressFieldNames = {
    addressLine1: FIELD_NAMES.addressLine1,
    addressLine2: FIELD_NAMES.addressLine2,
    addressLine3: FIELD_NAMES.addressLine3,
    addressLine4: FIELD_NAMES.addressLine4,
    addressLine5: FIELD_NAMES.addressLine5,
    postalOrZipCode: FIELD_NAMES.postalOrZipCode,
    countryId: FIELD_NAMES.countryId,
  };
  public readonly bankFieldNames = mapCasesApplicantBankFieldNames(FIELD_NAMES);
  public readonly bankOptions = CASES_APPLICANT_BANK_OPTIONS;
  public readonly bankTypes = CASES_APPLICANT_BANK_TYPES;
  public readonly ukBankConditionalId = 'applicantUkBankConditional';
  public readonly nonUkBankConditionalId = 'applicantNonUkBankConditional';
  public readonly bankLayout = {
    headingMode: 'fieldset',
    nonUkFieldOrder: [
      'nonUkNameOnAccount',
      'nonUkBicSwiftCode',
      'nonUkIban',
      'nonUkPaymentReference',
      'nonUkBankName',
      'nonUkBranchSortCode',
      'nonUkAccountNumber',
    ],
  } as const;

  private setupForm(): void {
    if (this.accountContext())
      this.fieldErrors = casesApplicantAccountFieldErrors(this.fieldErrors, this.bankFieldNames.nonUkAccountNumber);
    const emailValidators = [optionalMaxLengthValidator(76), patternValidator(EMAIL_ADDRESS_PATTERN, 'emailPattern')];
    const contactControls = createCasesContactControls({
      emailValidators,
      telephoneValidators: [optionalMaxLengthValidator(35)],
    });
    const addressControls = createCasesAddressControls({
      requiredTextValidator: casesApplicantOrganisationTrimRequiredValidator,
      countryValidators: [Validators.required, createCasesCountrySelectionValidator(this.countryAutocompleteItems)],
    });
    this.bankControls = createCasesApplicantBankControls({
      bankTypeValidators: [Validators.required],
      nonUkAccountNumberValidators: [
        optionalMaxLengthValidator(20),
        ...(this.accountContext()
          ? [casesApplicantNonUkAccountNumberValidator(this.initialFormData[FIELD_NAMES.nonUkBankAccountNumber])]
          : []),
      ],
    });

    this.form = new FormGroup<IApplicantOrganisationFormControls>({
      create_casefile_applicant_organisation_name: new FormControl<string | null>(null, [
        casesApplicantOrganisationTrimRequiredValidator,
        Validators.maxLength(80),
      ]),
      create_casefile_applicant_organisation_foreign_authority_reference: new FormControl<string | null>(null, [
        casesApplicantOrganisationTrimRequiredValidator,
        patternValidator(ASCII_ALPHANUMERIC_PATTERN, 'pattern'),
        Validators.maxLength(40),
      ]),
      create_casefile_applicant_organisation_main_email_address: contactControls.mainEmailAddress,
      create_casefile_applicant_organisation_other_email_address: contactControls.otherEmailAddress,
      create_casefile_applicant_organisation_main_telephone_number: contactControls.mainTelephoneNumber,
      create_casefile_applicant_organisation_other_telephone_number: contactControls.otherTelephoneNumber,
      create_casefile_applicant_organisation_address_line_1: addressControls.addressLine1,
      create_casefile_applicant_organisation_address_line_2: addressControls.addressLine2,
      create_casefile_applicant_organisation_address_line_3: addressControls.addressLine3,
      create_casefile_applicant_organisation_address_line_4: addressControls.addressLine4,
      create_casefile_applicant_organisation_address_line_5: addressControls.addressLine5,
      create_casefile_applicant_organisation_postal_or_zip_code: addressControls.postalOrZipCode,
      create_casefile_applicant_organisation_country_id: addressControls.countryId,
      create_casefile_applicant_organisation_bank_type: this.bankControls.bankType,
      create_casefile_applicant_organisation_uk_bank_name_on_account: this.bankControls.ukBankNameOnAccount,
      create_casefile_applicant_organisation_uk_bank_sort_code: this.bankControls.ukBankSortCode,
      create_casefile_applicant_organisation_uk_bank_account_number: this.bankControls.ukBankAccountNumber,
      create_casefile_applicant_organisation_uk_bank_payment_reference: this.bankControls.ukBankPaymentReference,
      create_casefile_applicant_organisation_non_uk_bank_name_on_account: this.bankControls.nonUkBankNameOnAccount,
      create_casefile_applicant_organisation_non_uk_bank_bic_swift_code: this.bankControls.nonUkBankBicSwiftCode,
      create_casefile_applicant_organisation_non_uk_bank_iban: this.bankControls.nonUkBankIban,
      create_casefile_applicant_organisation_non_uk_bank_payment_reference: this.bankControls.nonUkBankPaymentReference,
      create_casefile_applicant_organisation_non_uk_bank_name: this.bankControls.nonUkBankName,
      create_casefile_applicant_organisation_non_uk_bank_branch_sort_code: this.bankControls.nonUkBankBranchSortCode,
      create_casefile_applicant_organisation_non_uk_bank_account_number: this.bankControls.nonUkBankAccountNumber,
    });

    this.bankBranchController = createCasesApplicantBankBranchController({
      internationalIdentifiers: this.accountContext() ? 'optional' : 'require-one',
      controls: this.bankControls,
      fieldNames: this.bankFieldNames,
      nonUkFieldOrder: this.bankLayout.nonUkFieldOrder,
      requiredTextValidator: casesApplicantOrganisationTrimRequiredValidator,
      clearErrors: (fieldNames) => this.clearBankBranchErrors(fieldNames),
      destroy$: this.bankBranchesDestroyed,
    });
  }

  private clearBankBranchErrors(controlNames: readonly string[]): void {
    for (const controlName of controlNames) {
      this.formControlErrorMessages[controlName] = null;
    }
    this.formErrorSummaryMessage = this.formErrorSummaryMessage.filter(
      (error) => !controlNames.includes(error.fieldId),
    );
    this.formErrors = (this.formErrors ?? []).filter((error) => !controlNames.includes(error.fieldId));
  }

  protected override hasUnsavedChanges(): boolean {
    if (!this.accountContext()) return super.hasUnsavedChanges();
    return casesAccountFormSnapshot(this.form.getRawValue()) !== this.entrySnapshot;
  }

  public override handleFormSubmit(event: SubmitEvent): void {
    event.preventDefault();
    if (this.pending()) return;
    if (!this.form.valid) {
      super.handleFormSubmit(event);
      return;
    }

    this.handleErrorMessages();
    this.formSubmitted = this.context().kind === 'creation';
    this.unsavedChanges.emit(this.hasUnsavedChanges());
    this.formSubmit.emit({
      formData: this.form.getRawValue(),
      nestedFlow: false,
    });
  }

  public override ngOnInit(): void {
    this.setupForm();
    this.setInitialErrorMessages();
    this.rePopulateForm(this.initialFormData);
    this.bankBranchController.connect();
    this.bankBranchController.applySelection(this.bankControls.bankType.value);
    if (this.accountContext()?.bankingVisible === false) {
      this.bankBranchController.applySelection(null);
      this.bankControls.bankType.disable({ emitEvent: false });
    }
    if (this.accountContext()) this.entrySnapshot = casesAccountFormSnapshot(this.form.getRawValue());
    super.ngOnInit();
  }

  public override ngOnDestroy(): void {
    this.bankBranchesDestroyed.next();
    this.bankBranchesDestroyed.complete();
    super.ngOnDestroy();
  }
}
