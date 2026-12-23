import { MojDatePickerComponent } from '@hmcts/opal-frontend-common/components/moj/moj-date-picker';
import { AlphagovAccessibleAutocompleteComponent } from '@hmcts/opal-frontend-common/components/alphagov/alphagov-accessible-autocomplete';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CasesBankDetailsComponent } from '../cases-bank-details/cases-bank-details.component';
import { CasesDateOfBirthAgeComponent } from '../cases-date-of-birth-age/cases-date-of-birth-age.component';
import { CasesRestrictedInformationComponent } from '../cases-restricted-information/cases-restricted-information.component';
import { CasesThirdPartyComponent } from '../cases-third-party/cases-third-party.component';
import { CASES_APPLICANT_BANK_TYPES } from '../../constants/cases-applicant-bank-types.constant';
import type { ICasesApplicantIndividualFormData } from './interfaces/cases-applicant-individual-form-data.interface';
import { CASES_CREATE_CASEFILE_APPLICANT_INDIVIDUAL_MOCKS } from '../../cases-create-casefile/cases-create-casefile-applicant-individual/mocks/cases-create-casefile-applicant-individual.mock';
import { CasesApplicantIndividualFormComponent } from './cases-applicant-individual-form.component';

describe('CasesApplicantIndividualFormComponent', () => {
  let fixture: ComponentFixture<CasesApplicantIndividualFormComponent>;
  let component: CasesApplicantIndividualFormComponent;

  const emptyFormData: ICasesApplicantIndividualFormData = {
    create_casefile_applicant_individual_title: null,
    create_casefile_applicant_individual_first_names: null,
    create_casefile_applicant_individual_last_name: null,
    create_casefile_applicant_individual_add_aliases: false,
    create_casefile_applicant_individual_aliases: [],
    create_casefile_applicant_individual_date_of_birth: null,
    create_casefile_applicant_individual_main_email_address: null,
    create_casefile_applicant_individual_other_email_address: null,
    create_casefile_applicant_individual_main_telephone_number: null,
    create_casefile_applicant_individual_other_telephone_number: null,
    create_casefile_applicant_individual_address_line_1: null,
    create_casefile_applicant_individual_address_line_2: null,
    create_casefile_applicant_individual_address_line_3: null,
    create_casefile_applicant_individual_address_line_4: null,
    create_casefile_applicant_individual_address_line_5: null,
    create_casefile_applicant_individual_postal_or_zip_code: null,
    create_casefile_applicant_individual_country_id: null,
    create_casefile_applicant_individual_send_correspondence_to_third_party: false,
    create_casefile_applicant_individual_third_party_name_or_organisation: null,
    create_casefile_applicant_individual_third_party_relationship: null,
    create_casefile_applicant_individual_third_party_reference: null,
    create_casefile_applicant_individual_third_party_address_line_1: null,
    create_casefile_applicant_individual_third_party_address_line_2: null,
    create_casefile_applicant_individual_third_party_address_line_3: null,
    create_casefile_applicant_individual_third_party_address_line_4: null,
    create_casefile_applicant_individual_third_party_address_line_5: null,
    create_casefile_applicant_individual_third_party_postal_or_zip_code: null,
    create_casefile_applicant_individual_third_party_country_id: null,
    create_casefile_applicant_individual_bank_type: null,
    create_casefile_applicant_individual_uk_bank_name_on_account: null,
    create_casefile_applicant_individual_uk_bank_sort_code: null,
    create_casefile_applicant_individual_uk_bank_account_number: null,
    create_casefile_applicant_individual_uk_bank_payment_reference: null,
    create_casefile_applicant_individual_non_uk_bank_name_on_account: null,
    create_casefile_applicant_individual_non_uk_bank_account_number: null,
    create_casefile_applicant_individual_non_uk_bank_payment_reference: null,
    create_casefile_applicant_individual_non_uk_bank_bic_swift_code: null,
    create_casefile_applicant_individual_non_uk_bank_iban: null,
    create_casefile_applicant_individual_non_uk_bank_name: null,
    create_casefile_applicant_individual_non_uk_bank_branch_sort_code: null,
    create_casefile_applicant_individual_restricted_information: false,
    create_casefile_applicant_individual_restricted_information_reason: null,
  };

  const conditionalControlNames = [
    'create_casefile_applicant_individual_third_party_name_or_organisation',
    'create_casefile_applicant_individual_third_party_relationship',
    'create_casefile_applicant_individual_third_party_reference',
    'create_casefile_applicant_individual_third_party_address_line_1',
    'create_casefile_applicant_individual_third_party_address_line_2',
    'create_casefile_applicant_individual_third_party_address_line_3',
    'create_casefile_applicant_individual_third_party_address_line_4',
    'create_casefile_applicant_individual_third_party_address_line_5',
    'create_casefile_applicant_individual_third_party_postal_or_zip_code',
    'create_casefile_applicant_individual_third_party_country_id',
    'create_casefile_applicant_individual_uk_bank_name_on_account',
    'create_casefile_applicant_individual_uk_bank_sort_code',
    'create_casefile_applicant_individual_uk_bank_account_number',
    'create_casefile_applicant_individual_uk_bank_payment_reference',
    'create_casefile_applicant_individual_non_uk_bank_name_on_account',
    'create_casefile_applicant_individual_non_uk_bank_account_number',
    'create_casefile_applicant_individual_non_uk_bank_payment_reference',
    'create_casefile_applicant_individual_non_uk_bank_bic_swift_code',
    'create_casefile_applicant_individual_non_uk_bank_iban',
    'create_casefile_applicant_individual_non_uk_bank_name',
    'create_casefile_applicant_individual_non_uk_bank_branch_sort_code',
    'create_casefile_applicant_individual_restricted_information_reason',
  ] as const;

  const thirdPartyControlNames = conditionalControlNames.slice(0, 10);
  const requiredThirdPartyControlNames = [
    'create_casefile_applicant_individual_third_party_name_or_organisation',
    'create_casefile_applicant_individual_third_party_relationship',
    'create_casefile_applicant_individual_third_party_address_line_1',
    'create_casefile_applicant_individual_third_party_country_id',
  ] as const;

  const createComponent = (): void => {
    fixture = TestBed.createComponent(CasesApplicantIndividualFormComponent);
    component = fixture.componentInstance;
    component.initialFormData = emptyFormData;
    component.countryAutocompleteItems = [
      { name: 'United Kingdom', value: 1 },
      { name: 'France', value: 2 },
    ];
    component.countrySelectOptions = [
      { name: 'United Kingdom', value: 1 },
      { name: 'France', value: 2 },
    ];
  };

  const setRenderedInputValue = (inputId: string, value: string): HTMLInputElement => {
    const input = fixture.nativeElement.querySelector(`#${inputId}`) as HTMLInputElement;
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    return input;
  };

  const selectBankType = (bankType: string): void => {
    (
      fixture.nativeElement.querySelector(
        `#create_casefile_applicant_individual_bank_type-${bankType}`,
      ) as HTMLInputElement
    ).click();
    fixture.detectChanges();
  };

  beforeEach(async () => {
    document.body.classList.add('govuk-frontend-supported', 'js-enabled');
    vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
    await TestBed.configureTestingModule({
      imports: [CasesApplicantIndividualFormComponent],
      providers: [provideRouter([])],
    }).compileComponents();

    createComponent();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('uses canonical, unique identifiers for every form control and error-summary target', () => {
    fixture.detectChanges();
    component.form.controls['create_casefile_applicant_individual_add_aliases'].setValue(true);
    component.form.controls['create_casefile_applicant_individual_send_correspondence_to_third_party'].setValue(true);
    component.form.controls['create_casefile_applicant_individual_restricted_information'].setValue(true);
    fixture.detectChanges();
    component.handleFormSubmit(new SubmitEvent('submit'));
    fixture.detectChanges();

    const controls = Array.from(
      fixture.nativeElement.querySelectorAll('input, select, textarea') as NodeListOf<HTMLElement>,
    );
    const ids = controls.map((control) => control.id);
    const names = controls.map((control) => control.getAttribute('name') ?? '');

    expect(ids.every((id) => id.startsWith('create_casefile_applicant_individual_'))).toBe(true);
    expect(names.every((name) => name.startsWith('create_casefile_applicant_individual_'))).toBe(true);
    expect(new Set(ids).size).toBe(ids.length);
    for (const controlName of Object.keys(component.form.controls).filter((name) => !name.endsWith('_aliases'))) {
      expect(names).toContain(controlName);
    }
    for (const error of component.formErrorSummaryMessage) {
      expect(fixture.nativeElement.querySelectorAll(`[id="${error.fieldId}"]`)).toHaveLength(1);
    }
  });

  it('builds every typed form control with empty core state and disabled conditional fields', () => {
    fixture.detectChanges();

    expect(Object.keys(component.form.controls).sort()).toEqual(Object.keys(emptyFormData).sort());
    expect(component.form.controls['create_casefile_applicant_individual_title'].value).toBeNull();
    expect(component.form.controls['create_casefile_applicant_individual_first_names'].hasError('required')).toBe(true);
    expect(component.form.controls['create_casefile_applicant_individual_last_name'].hasError('required')).toBe(true);
    expect(component.form.controls['create_casefile_applicant_individual_address_line_1'].hasError('required')).toBe(
      true,
    );
    expect(component.form.controls['create_casefile_applicant_individual_country_id'].hasError('required')).toBe(true);
    expect(component.form.controls['create_casefile_applicant_individual_aliases'].value).toEqual([]);
    for (const controlName of conditionalControlNames) {
      expect(component.form.controls[controlName].disabled).toBe(true);
    }
    expect(component.form.pristine).toBe(true);
  });

  it('passes the original form and applicant-specific contracts to the shared conditional sections', () => {
    fixture.detectChanges();

    const thirdParty = fixture.debugElement.query(By.directive(CasesThirdPartyComponent))
      .componentInstance as CasesThirdPartyComponent;
    expect(thirdParty.form).toBe(component.form);
    expect(thirdParty.formControlErrorMessages).toBe(component.formControlErrorMessages);
    expect(thirdParty.fieldNames).toEqual({
      nameOrOrganisation: 'create_casefile_applicant_individual_third_party_name_or_organisation',
      relationship: 'create_casefile_applicant_individual_third_party_relationship',
      reference: 'create_casefile_applicant_individual_third_party_reference',
      addressLine1: 'create_casefile_applicant_individual_third_party_address_line_1',
      addressLine2: 'create_casefile_applicant_individual_third_party_address_line_2',
      addressLine3: 'create_casefile_applicant_individual_third_party_address_line_3',
      addressLine4: 'create_casefile_applicant_individual_third_party_address_line_4',
      addressLine5: 'create_casefile_applicant_individual_third_party_address_line_5',
      postalOrZipCode: 'create_casefile_applicant_individual_third_party_postal_or_zip_code',
      countryId: 'create_casefile_applicant_individual_third_party_country_id',
    });
    expect(thirdParty.checkboxFieldName).toBe(
      'create_casefile_applicant_individual_send_correspondence_to_third_party',
    );
    expect(thirdParty.checkboxFieldsetId).toBe(
      'create_casefile_applicant_individual_send_correspondence_to_third_party_fieldset',
    );
    expect(thirdParty.conditionalId).toBe('applicantThirdPartyConditional');
    expect(thirdParty.relationshipLabel).toBe('Relationship to the applicant');
    expect(thirdParty.countrySelectOptions).toBe(component.countrySelectOptions);

    const restrictedInformation = fixture.debugElement.query(By.directive(CasesRestrictedInformationComponent))
      .componentInstance as CasesRestrictedInformationComponent;
    expect(restrictedInformation.form).toBe(component.form);
    expect(restrictedInformation.formControlErrorMessages).toBe(component.formControlErrorMessages);
    expect(restrictedInformation.checkboxFieldName).toBe('create_casefile_applicant_individual_restricted_information');
    expect(restrictedInformation.reasonFieldName).toBe(
      'create_casefile_applicant_individual_restricted_information_reason',
    );
    expect(restrictedInformation.checkboxFieldsetId).toBe(
      'create_casefile_applicant_individual_restricted_information_fieldset',
    );
    expect(restrictedInformation.conditionalId).toBe('applicantRestrictedInformationConditional');
    expect(restrictedInformation.checkboxLabel).toBe('Applicant’s personal information should not be shared');
  });

  it('passes the original form and individual bank layout to the shared Bank details section', () => {
    fixture.detectChanges();

    const bankDetails = fixture.debugElement.query(By.directive(CasesBankDetailsComponent))
      .componentInstance as CasesBankDetailsComponent;
    expect(bankDetails.form).toBe(component.form);
    expect(bankDetails.formControlErrorMessages).toBe(component.formControlErrorMessages);
    expect(bankDetails.fieldNames).toEqual({
      bankType: 'create_casefile_applicant_individual_bank_type',
      ukNameOnAccount: 'create_casefile_applicant_individual_uk_bank_name_on_account',
      ukSortCode: 'create_casefile_applicant_individual_uk_bank_sort_code',
      ukAccountNumber: 'create_casefile_applicant_individual_uk_bank_account_number',
      ukPaymentReference: 'create_casefile_applicant_individual_uk_bank_payment_reference',
      nonUkNameOnAccount: 'create_casefile_applicant_individual_non_uk_bank_name_on_account',
      nonUkAccountNumber: 'create_casefile_applicant_individual_non_uk_bank_account_number',
      nonUkPaymentReference: 'create_casefile_applicant_individual_non_uk_bank_payment_reference',
      nonUkBicSwiftCode: 'create_casefile_applicant_individual_non_uk_bank_bic_swift_code',
      nonUkIban: 'create_casefile_applicant_individual_non_uk_bank_iban',
      nonUkBankName: 'create_casefile_applicant_individual_non_uk_bank_name',
      nonUkBranchSortCode: 'create_casefile_applicant_individual_non_uk_bank_branch_sort_code',
    });
    expect(bankDetails.bankOptions).toBe(component.bankOptions);
    expect(bankDetails.bankTypes).toBe(component.bankTypes);
    expect(bankDetails.ukBankConditionalId).toBe('applicantUkBankConditional');
    expect(bankDetails.nonUkBankConditionalId).toBe('applicantNonUkBankConditional');
    expect(bankDetails.layout).toEqual({
      headingMode: 'heading',
      nonUkFieldOrder: [
        'nonUkNameOnAccount',
        'nonUkAccountNumber',
        'nonUkPaymentReference',
        'nonUkBicSwiftCode',
        'nonUkIban',
        'nonUkBankName',
        'nonUkBranchSortCode',
      ],
    });

    const bankHeading = Array.from(fixture.nativeElement.querySelectorAll('h2') as NodeListOf<HTMLHeadingElement>).find(
      (heading) => heading.textContent?.trim() === 'Bank details',
    );
    expect(bankHeading?.closest('legend')).toBeNull();
    expect(
      Array.from(
        fixture.nativeElement.querySelectorAll('#applicantNonUkBankConditional input') as NodeListOf<HTMLInputElement>,
      ).map(({ id }) => id),
    ).toEqual([
      'create_casefile_applicant_individual_non_uk_bank_name_on_account',
      'create_casefile_applicant_individual_non_uk_bank_account_number',
      'create_casefile_applicant_individual_non_uk_bank_payment_reference',
      'create_casefile_applicant_individual_non_uk_bank_bic_swift_code',
      'create_casefile_applicant_individual_non_uk_bank_iban',
      'create_casefile_applicant_individual_non_uk_bank_name',
      'create_casefile_applicant_individual_non_uk_bank_branch_sort_code',
    ]);
  });

  it('renders the required sections and actions in their exact order with free-text Title', () => {
    fixture.detectChanges();

    const orderedElements = Array.from(
      fixture.nativeElement.querySelectorAll('h1, h2, #returnToCaseDetails, #cancelApplicantDetails'),
    ) as HTMLElement[];

    expect(orderedElements.map((element) => element.textContent?.trim())).toEqual([
      'Applicant details',
      'Contact details',
      'Address',
      'Third party details',
      'Bank details',
      'Restricted information',
      'Return to case details',
      'Cancel',
    ]);
    expect(fixture.nativeElement.querySelector('#create_casefile_applicant_individual_title')).toBeInstanceOf(
      HTMLInputElement,
    );
    expect(fixture.nativeElement.querySelector('select#create_casefile_applicant_individual_title')).toBeNull();
  });

  it('hydrates saved identity, contact, address and indexed alias rows before first render', () => {
    component.initialFormData = {
      ...CASES_CREATE_CASEFILE_APPLICANT_INDIVIDUAL_MOCKS.validFormData,
      create_casefile_applicant_individual_aliases: [
        { firstNames: 'Alternative', lastName: 'Applicant' },
        { firstNames: 'Second', lastName: 'Alias' },
      ],
    };

    fixture.detectChanges();

    expect(component.form.controls['create_casefile_applicant_individual_title'].value).toBe('Mr');
    expect(component.form.controls['create_casefile_applicant_individual_first_names'].value).toBe('Test');
    expect(component.form.controls['create_casefile_applicant_individual_date_of_birth'].value).toBe('31/01/1990');
    expect(component.form.controls['create_casefile_applicant_individual_main_email_address'].value).toBe(
      'applicant@example.com',
    );
    expect(component.form.controls['create_casefile_applicant_individual_main_telephone_number'].value).toBe(
      '020 7946 0000',
    );
    expect(component.form.controls['create_casefile_applicant_individual_address_line_1'].value).toBe('1 Test Street');
    expect(component.form.controls['create_casefile_applicant_individual_country_id'].value).toBe(1);
    expect(component.aliasControls).toHaveLength(2);
    expect(component.form.controls['create_casefile_applicant_individual_aliases'].value).toEqual([
      {
        create_casefile_applicant_individual_alias_first_names_0: 'Alternative',
        create_casefile_applicant_individual_alias_last_name_0: 'Applicant',
      },
      {
        create_casefile_applicant_individual_alias_first_names_1: 'Second',
        create_casefile_applicant_individual_alias_last_name_1: 'Alias',
      },
    ]);
    expect(component.form.controls['create_casefile_applicant_individual_uk_bank_name_on_account'].enabled).toBe(true);
    expect(component.form.controls['create_casefile_applicant_individual_uk_bank_name_on_account'].value).toBe(
      'Test Applicant',
    );
    expect(component.form.pristine).toBe(true);
  });

  it('enforces the approved identity, contact and address validation boundaries', () => {
    fixture.detectChanges();

    component.form.controls['create_casefile_applicant_individual_title'].setValue('T'.repeat(21));
    component.form.controls['create_casefile_applicant_individual_first_names'].setValue('   ');
    component.form.controls['create_casefile_applicant_individual_last_name'].setValue('L'.repeat(51));
    component.form.controls['create_casefile_applicant_individual_date_of_birth'].setValue('01/01/2999');
    component.form.controls['create_casefile_applicant_individual_main_email_address'].setValue('invalid');
    component.form.controls['create_casefile_applicant_individual_main_telephone_number'].setValue('1'.repeat(36));
    component.form.controls['create_casefile_applicant_individual_address_line_1'].setValue('\t');
    component.form.controls['create_casefile_applicant_individual_address_line_2'].setValue('A'.repeat(31));
    component.form.controls['create_casefile_applicant_individual_postal_or_zip_code'].setValue('P'.repeat(11));

    expect(component.form.controls['create_casefile_applicant_individual_title'].hasError('maxlength')).toBe(true);
    expect(component.form.controls['create_casefile_applicant_individual_first_names'].hasError('required')).toBe(true);
    expect(component.form.controls['create_casefile_applicant_individual_last_name'].hasError('maxlength')).toBe(true);
    expect(
      component.form.controls['create_casefile_applicant_individual_date_of_birth'].hasError('invalidDateOfBirth'),
    ).toBe(true);
    component.form.controls['create_casefile_applicant_individual_date_of_birth'].setValue('31/02/2020');
    expect(component.form.controls['create_casefile_applicant_individual_date_of_birth'].hasError('invalidDate')).toBe(
      true,
    );
    component.form.controls['create_casefile_applicant_individual_date_of_birth'].setValue('2020-01-31');
    expect(
      component.form.controls['create_casefile_applicant_individual_date_of_birth'].hasError('invalidDateFormat'),
    ).toBe(true);
    expect(
      component.form.controls['create_casefile_applicant_individual_main_email_address'].hasError('emailPattern'),
    ).toBe(true);
    expect(
      component.form.controls['create_casefile_applicant_individual_main_telephone_number'].hasError('maxlength'),
    ).toBe(true);
    component.form.controls['create_casefile_applicant_individual_main_telephone_number'].setValue(
      'international + value',
    );
    expect(component.form.controls['create_casefile_applicant_individual_main_telephone_number'].errors).toBeNull();
    expect(component.form.controls['create_casefile_applicant_individual_address_line_1'].hasError('required')).toBe(
      true,
    );
    expect(component.form.controls['create_casefile_applicant_individual_address_line_2'].hasError('maxlength')).toBe(
      true,
    );
    expect(
      component.form.controls['create_casefile_applicant_individual_postal_or_zip_code'].hasError('maxlength'),
    ).toBe(true);
  });

  it('accepts only supplied Country IDs while preserving an invalid hydrated value for correction', () => {
    component.initialFormData = {
      ...CASES_CREATE_CASEFILE_APPLICANT_INDIVIDUAL_MOCKS.validFormData,
      create_casefile_applicant_individual_country_id: 99,
    };
    fixture.detectChanges();

    expect(component.form.controls['create_casefile_applicant_individual_country_id'].value).toBe(99);
    expect(component.form.controls['create_casefile_applicant_individual_country_id'].hasError('required')).toBe(true);

    component.form.controls['create_casefile_applicant_individual_country_id'].setValue(2);
    expect(component.form.controls['create_casefile_applicant_individual_country_id'].errors).toBeNull();
  });

  it('reveals third-party controls from the rendered checkbox in logical keyboard order and applies requiredness', () => {
    const unsavedChangesSpy = vi.spyOn(component['unsavedChanges'], 'emit');
    fixture.detectChanges();
    const checkbox = fixture.nativeElement.querySelector(
      '#create_casefile_applicant_individual_send_correspondence_to_third_party',
    ) as HTMLInputElement;

    checkbox.click();
    fixture.detectChanges();

    const conditional = fixture.nativeElement.querySelector(
      '#applicantThirdPartyConditional-conditional',
    ) as HTMLDivElement;
    const checkboxesHost = checkbox.closest('opal-lib-govuk-checkboxes') as HTMLElement;
    expect(checkbox.checked).toBe(true);
    expect(checkbox.getAttribute('data-aria-controls')).toBe(conditional.id);
    expect(checkboxesHost.nextElementSibling).toBe(conditional);
    expect(
      Array.from(conditional.querySelectorAll<HTMLInputElement | HTMLSelectElement>('input, select')).map(
        (control) => control.id,
      ),
    ).toEqual(thirdPartyControlNames);
    for (const controlName of thirdPartyControlNames) {
      const control = component.form.controls[controlName];
      expect(control.enabled).toBe(true);
      expect(control.hasError('required')).toBe(requiredThirdPartyControlNames.includes(controlName as never));
    }
    expect(component.form.dirty).toBe(true);
    expect(unsavedChangesSpy).toHaveBeenCalledTimes(1);
    expect(unsavedChangesSpy).toHaveBeenCalledWith(true);
  });

  it('preserves all third-party maximum lengths when the branch becomes required', () => {
    fixture.detectChanges();
    (
      fixture.nativeElement.querySelector(
        '#create_casefile_applicant_individual_send_correspondence_to_third_party',
      ) as HTMLInputElement
    ).click();

    const maximumLengths = {
      create_casefile_applicant_individual_third_party_name_or_organisation: 40,
      create_casefile_applicant_individual_third_party_relationship: 40,
      create_casefile_applicant_individual_third_party_reference: 40,
      create_casefile_applicant_individual_third_party_address_line_1: 30,
      create_casefile_applicant_individual_third_party_address_line_2: 30,
      create_casefile_applicant_individual_third_party_address_line_3: 30,
      create_casefile_applicant_individual_third_party_address_line_4: 30,
      create_casefile_applicant_individual_third_party_address_line_5: 30,
      create_casefile_applicant_individual_third_party_postal_or_zip_code: 10,
    } as const;

    for (const controlName of Object.keys(maximumLengths) as Array<keyof typeof maximumLengths>) {
      const maximumLength = maximumLengths[controlName];
      component.form.controls[controlName].setValue('X'.repeat(maximumLength + 1));
      expect(component.form.controls[controlName].hasError('maxlength')).toBe(true);
    }
  });

  it('reveals a required 250-character restricted-information Reason from the rendered checkbox', () => {
    const unsavedChangesSpy = vi.spyOn(component['unsavedChanges'], 'emit');
    fixture.detectChanges();
    const checkbox = fixture.nativeElement.querySelector(
      '#create_casefile_applicant_individual_restricted_information',
    ) as HTMLInputElement;

    checkbox.click();
    fixture.detectChanges();

    const conditional = fixture.nativeElement.querySelector(
      '#applicantRestrictedInformationConditional-conditional',
    ) as HTMLDivElement;
    const reason = fixture.nativeElement.querySelector(
      '#create_casefile_applicant_individual_restricted_information_reason',
    ) as HTMLTextAreaElement;
    const reasonControl = component.form.controls['create_casefile_applicant_individual_restricted_information_reason'];
    expect(checkbox.checked).toBe(true);
    expect(checkbox.getAttribute('data-aria-controls')).toBe(conditional.id);
    expect(checkbox.closest('.govuk-checkboxes__item')?.nextElementSibling).toBe(conditional);
    expect(conditional.querySelector('textarea')).toBe(reason);
    expect(reasonControl.enabled).toBe(true);
    expect(reasonControl.hasError('required')).toBe(true);
    expect(unsavedChangesSpy).toHaveBeenCalledTimes(1);
    reasonControl.setValue('R'.repeat(251));
    expect(reasonControl.hasError('maxlength')).toBe(true);
  });

  it('hydrates selected third-party and restricted-information branches before first render without marking dirty', () => {
    component.initialFormData = {
      ...CASES_CREATE_CASEFILE_APPLICANT_INDIVIDUAL_MOCKS.validFormData,
      create_casefile_applicant_individual_send_correspondence_to_third_party: true,
      create_casefile_applicant_individual_third_party_name_or_organisation: 'Support contact',
      create_casefile_applicant_individual_third_party_relationship: 'Representative',
      create_casefile_applicant_individual_third_party_reference: 'REF-123',
      create_casefile_applicant_individual_third_party_address_line_1: '2 Test Street',
      create_casefile_applicant_individual_third_party_address_line_2: 'Test Town',
      create_casefile_applicant_individual_third_party_address_line_3: 'Test County',
      create_casefile_applicant_individual_third_party_address_line_4: 'Test Region',
      create_casefile_applicant_individual_third_party_address_line_5: 'United Kingdom',
      create_casefile_applicant_individual_third_party_postal_or_zip_code: 'TE2 2ST',
      create_casefile_applicant_individual_third_party_country_id: 2,
      create_casefile_applicant_individual_restricted_information: true,
      create_casefile_applicant_individual_restricted_information_reason: 'Court order',
    };

    fixture.detectChanges();

    expect(
      (
        fixture.nativeElement.querySelector(
          '#create_casefile_applicant_individual_send_correspondence_to_third_party',
        ) as HTMLInputElement
      ).checked,
    ).toBe(true);
    expect(
      (
        fixture.nativeElement.querySelector(
          '#create_casefile_applicant_individual_restricted_information',
        ) as HTMLInputElement
      ).checked,
    ).toBe(true);
    expect(fixture.nativeElement.querySelector('#applicantThirdPartyConditional-conditional')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('#applicantRestrictedInformationConditional-conditional')).toBeTruthy();
    expect(component.form.controls['create_casefile_applicant_individual_third_party_name_or_organisation'].value).toBe(
      'Support contact',
    );
    expect(component.form.controls['create_casefile_applicant_individual_third_party_country_id'].value).toBe(2);
    expect(component.form.controls['create_casefile_applicant_individual_restricted_information_reason'].value).toBe(
      'Court order',
    );
    for (const controlName of [
      ...thirdPartyControlNames,
      'create_casefile_applicant_individual_restricted_information_reason',
    ] as const) {
      expect(component.form.controls[controlName].enabled).toBe(true);
    }
    expect(component.form.pristine).toBe(true);
  });

  it('normalises the rendered third-party Country selection to a number before submission', () => {
    component.initialFormData = {
      ...CASES_CREATE_CASEFILE_APPLICANT_INDIVIDUAL_MOCKS.validFormData,
      create_casefile_applicant_individual_send_correspondence_to_third_party: true,
      create_casefile_applicant_individual_third_party_name_or_organisation: 'Support contact',
      create_casefile_applicant_individual_third_party_relationship: 'Representative',
      create_casefile_applicant_individual_third_party_address_line_1: '2 Test Street',
      create_casefile_applicant_individual_third_party_country_id: null,
    };
    const formSubmitSpy = vi.spyOn(component['formSubmit'], 'emit');
    fixture.detectChanges();
    const select = fixture.nativeElement.querySelector(
      '#create_casefile_applicant_individual_third_party_country_id',
    ) as HTMLSelectElement;

    select.value = '2';
    select.dispatchEvent(new Event('change', { bubbles: true }));
    (fixture.nativeElement.querySelector('#returnToCaseDetails') as HTMLButtonElement).click();

    expect(formSubmitSpy).toHaveBeenCalledOnce();
    const submittedCountryId =
      formSubmitSpy.mock.calls[0]?.[0]?.formData.create_casefile_applicant_individual_third_party_country_id;
    expect(submittedCountryId).toBe(2);
    expect(typeof submittedCountryId).toBe('number');
  });

  it('clears, disables and removes errors for deselected rendered branches without duplicate dirty emissions', () => {
    component.initialFormData = {
      ...CASES_CREATE_CASEFILE_APPLICANT_INDIVIDUAL_MOCKS.validFormData,
      create_casefile_applicant_individual_send_correspondence_to_third_party: true,
      create_casefile_applicant_individual_third_party_name_or_organisation: 'Support contact',
      create_casefile_applicant_individual_third_party_relationship: 'Representative',
      create_casefile_applicant_individual_third_party_reference: 'REF-123',
      create_casefile_applicant_individual_third_party_address_line_1: '2 Test Street',
      create_casefile_applicant_individual_third_party_address_line_2: 'Test Town',
      create_casefile_applicant_individual_third_party_address_line_3: 'Test County',
      create_casefile_applicant_individual_third_party_address_line_4: 'Test Region',
      create_casefile_applicant_individual_third_party_address_line_5: 'United Kingdom',
      create_casefile_applicant_individual_third_party_postal_or_zip_code: 'TE2 2ST',
      create_casefile_applicant_individual_third_party_country_id: 2,
      create_casefile_applicant_individual_restricted_information: true,
      create_casefile_applicant_individual_restricted_information_reason: 'Court order',
    };
    const unsavedChangesSpy = vi.spyOn(component['unsavedChanges'], 'emit');
    fixture.detectChanges();
    component.form.controls['create_casefile_applicant_individual_third_party_name_or_organisation'].setValue('');
    component.form.controls['create_casefile_applicant_individual_restricted_information_reason'].setValue('   ');
    (fixture.nativeElement.querySelector('#returnToCaseDetails') as HTMLButtonElement).click();
    expect(component.formErrorSummaryMessage).toContainEqual({
      fieldId: 'create_casefile_applicant_individual_third_party_name_or_organisation',
      message: 'Enter name or organisation',
    });
    expect(component.formErrorSummaryMessage).toContainEqual({
      fieldId: 'create_casefile_applicant_individual_restricted_information_reason',
      message: 'Enter a reason',
    });
    unsavedChangesSpy.mockClear();

    (
      fixture.nativeElement.querySelector(
        '#create_casefile_applicant_individual_send_correspondence_to_third_party',
      ) as HTMLInputElement
    ).click();
    (
      fixture.nativeElement.querySelector(
        '#create_casefile_applicant_individual_restricted_information',
      ) as HTMLInputElement
    ).click();
    fixture.detectChanges();

    const deselectedControlNames = [
      ...thirdPartyControlNames,
      'create_casefile_applicant_individual_restricted_information_reason',
    ] as const;
    for (const controlName of deselectedControlNames) {
      expect(component.form.controls[controlName].disabled).toBe(true);
      expect(component.form.controls[controlName].value).toBeNull();
      expect(component.formControlErrorMessages[controlName]).toBeNull();
    }
    expect(
      component.formErrorSummaryMessage.some((error) => deselectedControlNames.includes(error.fieldId as never)),
    ).toBe(false);
    expect(component.formErrors.some((error) => deselectedControlNames.includes(error.fieldId as never))).toBe(false);
    expect(fixture.nativeElement.querySelector('#applicantThirdPartyConditional-conditional')).toBeNull();
    expect(fixture.nativeElement.querySelector('#applicantRestrictedInformationConditional-conditional')).toBeNull();
    expect(unsavedChangesSpy).toHaveBeenCalledTimes(2);
    expect(unsavedChangesSpy).toHaveBeenNthCalledWith(1, true);
    expect(unsavedChangesSpy).toHaveBeenNthCalledWith(2, true);
  });

  it('keeps Country required when the supplied allow-list is empty', () => {
    component.countryAutocompleteItems = [];
    component.initialFormData = {
      ...CASES_CREATE_CASEFILE_APPLICANT_INDIVIDUAL_MOCKS.validFormData,
      create_casefile_applicant_individual_country_id: 1,
    };
    fixture.detectChanges();

    expect(component.form.controls['create_casefile_applicant_individual_country_id'].value).toBe(1);
    expect(component.form.controls['create_casefile_applicant_individual_country_id'].hasError('required')).toBe(true);
  });

  it('renders one required Bank details radio group with all three approved choices', () => {
    fixture.detectChanges();

    const bankFieldset = fixture.nativeElement.querySelector(
      '#create_casefile_applicant_individual_bank_type',
    ) as HTMLFieldSetElement;
    const labels = Array.from(bankFieldset.querySelectorAll('.govuk-radios__label')).map((label) =>
      label.textContent?.trim(),
    );

    expect(labels).toEqual(['UK bank account', 'Non-UK bank account', 'None or not applicable']);
    (fixture.nativeElement.querySelector('#returnToCaseDetails') as HTMLButtonElement).click();
    expect(component.form.controls['create_casefile_applicant_individual_bank_type'].hasError('required')).toBe(true);
    expect(component.formErrorSummaryMessage).toContainEqual({
      fieldId: 'create_casefile_applicant_individual_bank_type',
      message: 'Select an option',
    });
  });

  it('describes and controls both bank detail reveals without unsupported expanded state', async () => {
    fixture.detectChanges();
    await fixture.whenStable();

    const revealOptions = [
      {
        bankType: CASES_APPLICANT_BANK_TYPES.UK,
        conditionalId: 'applicantUkBankConditional',
        description: 'Selecting UK bank account reveals the UK bank details fields.',
      },
      {
        bankType: CASES_APPLICANT_BANK_TYPES.NON_UK,
        conditionalId: 'applicantNonUkBankConditional',
        description: 'Selecting Non-UK bank account reveals the non-UK bank details fields.',
      },
    ] as const;

    for (const { bankType, conditionalId, description } of revealOptions) {
      const radio = fixture.nativeElement.querySelector(
        `#create_casefile_applicant_individual_bank_type-${bankType}`,
      ) as HTMLInputElement;
      const conditional = fixture.nativeElement.querySelector(`#${conditionalId}`) as HTMLDivElement;
      const descriptionId = `create_casefile_applicant_individual_bank_type-${bankType}-description`;
      const descriptionElement = fixture.nativeElement.querySelector(`#${descriptionId}`) as HTMLSpanElement;

      expect(radio.getAttribute('aria-controls')).toBe(conditionalId);
      expect(radio.getAttribute('aria-describedby')).toBe(descriptionId);
      expect(radio.hasAttribute('aria-expanded')).toBe(false);
      expect(descriptionElement.classList.contains('govuk-visually-hidden')).toBe(true);
      expect(descriptionElement.textContent?.trim()).toBe(description);
      expect(conditional.classList.contains('govuk-radios__conditional--hidden')).toBe(true);

      selectBankType(bankType);
      await fixture.whenStable();

      expect(conditional.classList.contains('govuk-radios__conditional--hidden')).toBe(false);
      expect(radio.hasAttribute('aria-expanded')).toBe(false);
    }

    const noneRadio = fixture.nativeElement.querySelector(
      '#create_casefile_applicant_individual_bank_type-none',
    ) as HTMLInputElement;
    expect(noneRadio.hasAttribute('aria-controls')).toBe(false);
    expect(noneRadio.hasAttribute('aria-describedby')).toBe(false);
    expect(noneRadio.hasAttribute('aria-expanded')).toBe(false);
  });

  it('enables only the UK branch and accepts both exact sort-code formats with 6-to-8 digit account numbers', () => {
    component.initialFormData = {
      ...CASES_CREATE_CASEFILE_APPLICANT_INDIVIDUAL_MOCKS.validFormData,
      create_casefile_applicant_individual_bank_type: null,
      create_casefile_applicant_individual_uk_bank_name_on_account: null,
      create_casefile_applicant_individual_uk_bank_sort_code: null,
      create_casefile_applicant_individual_uk_bank_account_number: null,
      create_casefile_applicant_individual_uk_bank_payment_reference: null,
    };
    fixture.detectChanges();

    selectBankType(CASES_APPLICANT_BANK_TYPES.UK);

    const ukControls = [
      'create_casefile_applicant_individual_uk_bank_name_on_account',
      'create_casefile_applicant_individual_uk_bank_sort_code',
      'create_casefile_applicant_individual_uk_bank_account_number',
      'create_casefile_applicant_individual_uk_bank_payment_reference',
    ] as const;
    const nonUkControls = conditionalControlNames.slice(14, 21);
    for (const controlName of ukControls) {
      expect(component.form.controls[controlName].enabled).toBe(true);
      expect(component.form.controls[controlName].hasError('required')).toBe(true);
    }
    for (const controlName of nonUkControls) {
      expect(component.form.controls[controlName].disabled).toBe(true);
    }

    component.form.controls['create_casefile_applicant_individual_uk_bank_name_on_account'].setValue('Account holder');
    component.form.controls['create_casefile_applicant_individual_uk_bank_payment_reference'].setValue('PAY-001');
    component.form.controls['create_casefile_applicant_individual_uk_bank_sort_code'].setValue('112233');
    component.form.controls['create_casefile_applicant_individual_uk_bank_account_number'].setValue('123456');
    expect(component.form.controls['create_casefile_applicant_individual_uk_bank_sort_code'].errors).toBeNull();
    expect(component.form.controls['create_casefile_applicant_individual_uk_bank_account_number'].errors).toBeNull();

    component.form.controls['create_casefile_applicant_individual_uk_bank_sort_code'].setValue('11-22-33');
    component.form.controls['create_casefile_applicant_individual_uk_bank_account_number'].setValue('12345678');
    expect(component.form.controls['create_casefile_applicant_individual_uk_bank_sort_code'].errors).toBeNull();
    expect(component.form.controls['create_casefile_applicant_individual_uk_bank_account_number'].errors).toBeNull();
    expect(component.form.valid).toBe(true);
  });

  it('rejects invalid UK sort-code and account-number formats with deterministic errors', () => {
    component.initialFormData = CASES_CREATE_CASEFILE_APPLICANT_INDIVIDUAL_MOCKS.validFormData;
    fixture.detectChanges();

    const sortCode = component.form.controls['create_casefile_applicant_individual_uk_bank_sort_code'];
    const accountNumber = component.form.controls['create_casefile_applicant_individual_uk_bank_account_number'];

    sortCode.setValue('11 22 33');
    expect(sortCode.hasError('ukSortCodePattern')).toBe(true);
    sortCode.setValue('12345');
    expect(sortCode.hasError('ukSortCodeLength')).toBe(true);
    accountNumber.setValue('12345A');
    expect(accountNumber.hasError('ukAccountNumberPattern')).toBe(true);
    accountNumber.setValue('12345');
    expect(accountNumber.hasError('ukAccountNumberLength')).toBe(true);
  });

  it('requires a non-UK payment reference before accepting an otherwise valid account', () => {
    component.initialFormData = {
      ...CASES_CREATE_CASEFILE_APPLICANT_INDIVIDUAL_MOCKS.validFormData,
      create_casefile_applicant_individual_bank_type: CASES_APPLICANT_BANK_TYPES.NON_UK,
      create_casefile_applicant_individual_uk_bank_name_on_account: null,
      create_casefile_applicant_individual_uk_bank_sort_code: null,
      create_casefile_applicant_individual_uk_bank_account_number: null,
      create_casefile_applicant_individual_uk_bank_payment_reference: null,
      create_casefile_applicant_individual_non_uk_bank_name_on_account: 'Account holder',
      create_casefile_applicant_individual_non_uk_bank_bic_swift_code: 'ABCDEFGH',
    };
    fixture.detectChanges();

    expect(component.form.controls['create_casefile_applicant_individual_non_uk_bank_name_on_account'].enabled).toBe(
      true,
    );
    const reference = component.form.controls.create_casefile_applicant_individual_non_uk_bank_payment_reference;
    expect(reference.hasError('required')).toBe(true);
    component.handleFormSubmit(new SubmitEvent('submit'));
    expect(
      component.formControlErrorMessages['create_casefile_applicant_individual_non_uk_bank_payment_reference'],
    ).toBe('Enter non-UK bank account payment reference');
    reference.setValue('PAY-9817');
    expect(reference.valid).toBe(true);
    expect(
      component.form.controls['create_casefile_applicant_individual_non_uk_bank_bic_swift_code'].errors,
    ).toBeNull();
    expect(component.form.controls['create_casefile_applicant_individual_non_uk_bank_iban'].errors).toBeNull();
    expect(component.form.valid).toBe(true);
  });

  it('accepts a non-UK account with a valid IBAN and revalidates the BIC requirement when IBAN changes', () => {
    component.initialFormData = {
      ...CASES_CREATE_CASEFILE_APPLICANT_INDIVIDUAL_MOCKS.validFormData,
      create_casefile_applicant_individual_bank_type: CASES_APPLICANT_BANK_TYPES.NON_UK,
      create_casefile_applicant_individual_uk_bank_name_on_account: null,
      create_casefile_applicant_individual_uk_bank_sort_code: null,
      create_casefile_applicant_individual_uk_bank_account_number: null,
      create_casefile_applicant_individual_uk_bank_payment_reference: null,
      create_casefile_applicant_individual_non_uk_bank_name_on_account: 'Account holder',
      create_casefile_applicant_individual_non_uk_bank_payment_reference: 'PAY-9817',
      create_casefile_applicant_individual_non_uk_bank_bic_swift_code: null,
      create_casefile_applicant_individual_non_uk_bank_iban: null,
    };
    fixture.detectChanges();

    const bic = component.form.controls['create_casefile_applicant_individual_non_uk_bank_bic_swift_code'];
    const iban = component.form.controls['create_casefile_applicant_individual_non_uk_bank_iban'];
    expect(bic.hasError('internationalIdentifierRequired')).toBe(true);

    iban.setValue('GB82WEST12345698765432');

    expect(iban.errors).toBeNull();
    expect(bic.errors).toBeNull();
    expect(component.form.valid).toBe(true);
  });

  it('requires one international identifier and applies raw exact identifier and branch-code formats', () => {
    const formSubmitSpy = vi.spyOn(component['formSubmit'], 'emit');
    component.initialFormData = {
      ...CASES_CREATE_CASEFILE_APPLICANT_INDIVIDUAL_MOCKS.validFormData,
      create_casefile_applicant_individual_bank_type: CASES_APPLICANT_BANK_TYPES.NON_UK,
      create_casefile_applicant_individual_uk_bank_name_on_account: null,
      create_casefile_applicant_individual_uk_bank_sort_code: null,
      create_casefile_applicant_individual_uk_bank_account_number: null,
      create_casefile_applicant_individual_uk_bank_payment_reference: null,
      create_casefile_applicant_individual_non_uk_bank_name_on_account: 'Account holder',
      create_casefile_applicant_individual_non_uk_bank_bic_swift_code: null,
      create_casefile_applicant_individual_non_uk_bank_iban: null,
    };
    fixture.detectChanges();

    const bic = component.form.controls['create_casefile_applicant_individual_non_uk_bank_bic_swift_code'];
    const iban = component.form.controls['create_casefile_applicant_individual_non_uk_bank_iban'];
    const branchCode = component.form.controls['create_casefile_applicant_individual_non_uk_bank_branch_sort_code'];
    expect(bic.hasError('internationalIdentifierRequired')).toBe(true);

    bic.setValue('ABC 1234');
    expect(bic.hasError('internationalIdentifierPattern')).toBe(true);
    bic.setValue('DEUTDEFF5');
    expect(bic.hasError('internationalIdentifierPattern')).toBe(true);
    bic.setValue(null);
    iban.setValue('A');
    expect(iban.hasError('internationalIdentifierPattern')).toBe(true);
    iban.setValue('GB82 WEST');
    expect(iban.hasError('internationalIdentifierPattern')).toBe(true);
    iban.setValue('GB82WEST12345698765433');
    expect(iban.hasError('internationalIdentifierPattern')).toBe(true);
    (fixture.nativeElement.querySelector('#returnToCaseDetails') as HTMLButtonElement).click();
    expect(formSubmitSpy).not.toHaveBeenCalled();
    iban.setValue('A'.repeat(35));
    expect(iban.hasError('internationalIdentifierPattern')).toBe(true);
    iban.setValue('GB82WEST12345698765432');
    branchCode.setValue('123A');
    expect(branchCode.hasError('branchSortCodePattern')).toBe(true);
    branchCode.setValue('1'.repeat(13));
    expect(branchCode.hasError('branchSortCodeLength')).toBe(true);
  });

  it('clears inactive bank values and errors when switching mutually exclusive rendered branches', () => {
    component.initialFormData = CASES_CREATE_CASEFILE_APPLICANT_INDIVIDUAL_MOCKS.validFormData;
    fixture.detectChanges();
    component.form.controls['create_casefile_applicant_individual_uk_bank_sort_code'].setValue('invalid');
    (fixture.nativeElement.querySelector('#returnToCaseDetails') as HTMLButtonElement).click();
    expect(component.formErrorSummaryMessage).toContainEqual({
      fieldId: 'create_casefile_applicant_individual_uk_bank_sort_code',
      message: 'Enter correct sort code',
    });

    selectBankType(CASES_APPLICANT_BANK_TYPES.NON_UK);

    for (const controlName of conditionalControlNames.slice(10, 14)) {
      expect(component.form.controls[controlName].disabled).toBe(true);
      expect(component.form.controls[controlName].value).toBeNull();
      expect(component.formControlErrorMessages[controlName]).toBeNull();
    }
    expect(
      component.formErrorSummaryMessage.some((error) =>
        error.fieldId.startsWith('create_casefile_applicant_individual_uk_bank_'),
      ),
    ).toBe(false);

    component.form.controls['create_casefile_applicant_individual_non_uk_bank_name_on_account'].setValue(
      'Account holder',
    );
    component.form.controls['create_casefile_applicant_individual_non_uk_bank_bic_swift_code'].setValue('ABCDEFGH');
    selectBankType(CASES_APPLICANT_BANK_TYPES.NONE);

    for (const controlName of conditionalControlNames.slice(14, 21)) {
      expect(component.form.controls[controlName].disabled).toBe(true);
      expect(component.form.controls[controlName].value).toBeNull();
    }
    expect(component.form.valid).toBe(true);
  });

  it('restores the selected saved bank branch before first render without marking the form dirty', () => {
    component.initialFormData = {
      ...CASES_CREATE_CASEFILE_APPLICANT_INDIVIDUAL_MOCKS.validFormData,
      create_casefile_applicant_individual_bank_type: CASES_APPLICANT_BANK_TYPES.NON_UK,
      create_casefile_applicant_individual_uk_bank_name_on_account: null,
      create_casefile_applicant_individual_uk_bank_sort_code: null,
      create_casefile_applicant_individual_uk_bank_account_number: null,
      create_casefile_applicant_individual_uk_bank_payment_reference: null,
      create_casefile_applicant_individual_non_uk_bank_name_on_account: 'Saved account',
      create_casefile_applicant_individual_non_uk_bank_account_number: 'ACC-123',
      create_casefile_applicant_individual_non_uk_bank_payment_reference: null,
      create_casefile_applicant_individual_non_uk_bank_bic_swift_code: 'ABCDEFGH',
      create_casefile_applicant_individual_non_uk_bank_iban: null,
      create_casefile_applicant_individual_non_uk_bank_name: 'Saved bank',
      create_casefile_applicant_individual_non_uk_bank_branch_sort_code: '123456',
    };
    fixture.detectChanges();

    expect(
      (
        fixture.nativeElement.querySelector(
          '#create_casefile_applicant_individual_bank_type-non-uk',
        ) as HTMLInputElement
      ).checked,
    ).toBe(true);
    expect(component.form.controls['create_casefile_applicant_individual_non_uk_bank_name_on_account'].value).toBe(
      'Saved account',
    );
    expect(component.form.controls['create_casefile_applicant_individual_non_uk_bank_bic_swift_code'].value).toBe(
      'ABCDEFGH',
    );
    expect(component.form.controls['create_casefile_applicant_individual_non_uk_bank_name_on_account'].enabled).toBe(
      true,
    );
    expect(component.form.controls['create_casefile_applicant_individual_uk_bank_name_on_account'].disabled).toBe(true);
    expect(component.form.pristine).toBe(true);
  });

  it('cleans up the IBAN-to-BIC revalidation subscription when destroyed', () => {
    component.initialFormData = {
      ...CASES_CREATE_CASEFILE_APPLICANT_INDIVIDUAL_MOCKS.validFormData,
      create_casefile_applicant_individual_bank_type: CASES_APPLICANT_BANK_TYPES.NON_UK,
      create_casefile_applicant_individual_uk_bank_name_on_account: null,
      create_casefile_applicant_individual_uk_bank_sort_code: null,
      create_casefile_applicant_individual_uk_bank_account_number: null,
      create_casefile_applicant_individual_uk_bank_payment_reference: null,
      create_casefile_applicant_individual_non_uk_bank_name_on_account: 'Account holder',
      create_casefile_applicant_individual_non_uk_bank_bic_swift_code: null,
      create_casefile_applicant_individual_non_uk_bank_iban: null,
    };
    fixture.detectChanges();
    const bic = component.form.controls['create_casefile_applicant_individual_non_uk_bank_bic_swift_code'];
    const iban = component.form.controls['create_casefile_applicant_individual_non_uk_bank_iban'];
    const updateSpy = vi.spyOn(bic, 'updateValueAndValidity');

    iban.setValue('GB82WEST12345698765432');
    expect(updateSpy).toHaveBeenCalled();
    updateSpy.mockClear();

    fixture.destroy();
    iban.setValue('GB82WEST12345698765433');

    expect(updateSpy).not.toHaveBeenCalled();
  });

  it('creates and focuses one stable alias row from the rendered checkbox and emits dirty state', async () => {
    const unsavedChangesSpy = vi.spyOn(component['unsavedChanges'], 'emit');
    fixture.detectChanges();
    const addAliasesCheckbox = fixture.nativeElement.querySelector(
      '#create_casefile_applicant_individual_add_aliases',
    ) as HTMLInputElement;

    addAliasesCheckbox.click();

    expect(addAliasesCheckbox.checked).toBe(true);
    expect(component.aliasControls).toHaveLength(1);
    expect(component.aliasControls[0]).toEqual({
      create_casefile_applicant_individual_alias_first_names: {
        inputId: 'create_casefile_applicant_individual_alias_first_names_0',
        inputName: 'create_casefile_applicant_individual_alias_first_names_0',
        controlName: 'create_casefile_applicant_individual_alias_first_names_0',
      },
      create_casefile_applicant_individual_alias_last_name: {
        inputId: 'create_casefile_applicant_individual_alias_last_name_0',
        inputName: 'create_casefile_applicant_individual_alias_last_name_0',
        controlName: 'create_casefile_applicant_individual_alias_last_name_0',
      },
    });
    expect(component.form.dirty).toBe(true);
    expect(unsavedChangesSpy).toHaveBeenCalledWith(true);
    await vi.waitFor(() => {
      expect(document.activeElement).toBe(
        fixture.nativeElement.querySelector('#create_casefile_applicant_individual_alias_first_names_0'),
      );
    });
  });

  it('uses the rendered Add button to focus new rows, emit dirty state and enforce the five-row limit', async () => {
    component.initialFormData = {
      ...CASES_CREATE_CASEFILE_APPLICANT_INDIVIDUAL_MOCKS.validFormData,
      create_casefile_applicant_individual_aliases: [{ firstNames: 'Alternative', lastName: 'Applicant' }],
    };
    const unsavedChangesSpy = vi.spyOn(component['unsavedChanges'], 'emit');
    fixture.detectChanges();

    for (let index = 1; index < 5; index += 1) {
      (fixture.nativeElement.querySelector('#addApplicantAlias') as HTMLButtonElement).click();
    }

    expect(component.aliasControls).toHaveLength(5);
    expect(component.form.controls['create_casefile_applicant_individual_aliases'].value).toHaveLength(5);
    expect(fixture.nativeElement.querySelector('#addApplicantAlias')).toBeNull();
    expect(component.form.dirty).toBe(true);
    expect(unsavedChangesSpy).toHaveBeenCalledWith(true);
    await vi.waitFor(() => {
      expect(document.activeElement).toBe(
        fixture.nativeElement.querySelector('#create_casefile_applicant_individual_alias_first_names_4'),
      );
    });
  });

  it('does not add a sixth alias when the maximum number of rows already exists', () => {
    component.initialFormData = {
      ...CASES_CREATE_CASEFILE_APPLICANT_INDIVIDUAL_MOCKS.validFormData,
      create_casefile_applicant_individual_aliases: Array.from({ length: 5 }, () => ({
        firstNames: 'Alternative',
        lastName: 'Applicant',
      })),
    };
    fixture.detectChanges();

    component.addAlias(5, 'create_casefile_applicant_individual_aliases');

    expect(component.aliasControls).toHaveLength(5);
  });

  it('removes one of three aliases when its form row is missing an indexed field', () => {
    component.initialFormData = {
      ...CASES_CREATE_CASEFILE_APPLICANT_INDIVIDUAL_MOCKS.validFormData,
      create_casefile_applicant_individual_aliases: [
        { firstNames: 'First', lastName: 'Alias' },
        { firstNames: 'Second', lastName: 'Alias' },
        { firstNames: 'Third', lastName: 'Alias' },
      ],
    };
    fixture.detectChanges();
    const aliasRows = component.form.controls['create_casefile_applicant_individual_aliases'];
    aliasRows.at(1).removeControl('create_casefile_applicant_individual_alias_last_name_1');

    component.removeAlias(1, 'create_casefile_applicant_individual_aliases');

    expect(component.aliasControls).toHaveLength(2);
    expect(aliasRows).toHaveLength(2);
    expect(aliasRows.at(0).get('create_casefile_applicant_individual_alias_first_names_0')?.value).toBe('First');
    expect(aliasRows.at(1).get('create_casefile_applicant_individual_alias_first_names_2')?.value).toBe('Third');
    expect(component.form.dirty).toBe(true);
  });

  it('uses the rendered Remove link to clear only removed errors, emit dirty state and focus the remaining row', async () => {
    component.initialFormData = {
      ...CASES_CREATE_CASEFILE_APPLICANT_INDIVIDUAL_MOCKS.validFormData,
      create_casefile_applicant_individual_aliases: [
        { firstNames: '', lastName: '' },
        { firstNames: '', lastName: '' },
      ],
    };
    const unsavedChangesSpy = vi.spyOn(component['unsavedChanges'], 'emit');
    fixture.detectChanges();
    (fixture.nativeElement.querySelector('#returnToCaseDetails') as HTMLButtonElement).click();
    unsavedChangesSpy.mockClear();

    (
      fixture.nativeElement.querySelector('#applicantAliasesConditional-conditional a.govuk-link') as HTMLAnchorElement
    ).click();

    expect(component.aliasControls).toHaveLength(1);
    expect(component.form.dirty).toBe(true);
    expect(unsavedChangesSpy).toHaveBeenCalledWith(true);
    expect(component.formErrorSummaryMessage).toContainEqual({
      fieldId: 'create_casefile_applicant_individual_alias_first_names_0',
      message: 'Enter alias first name(s)',
    });
    expect(component.formErrorSummaryMessage.some((error: { fieldId: string }) => error.fieldId.endsWith('_1'))).toBe(
      false,
    );
    expect(component.formErrors.some((error: { fieldId: string }) => error.fieldId.endsWith('_1'))).toBe(false);
    await vi.waitFor(() => {
      expect(document.activeElement).toBe(
        fixture.nativeElement.querySelector('#create_casefile_applicant_individual_alias_first_names_0'),
      );
    });
  });

  it('uses the rendered checkbox to deselect aliases, clear their errors and emit dirty state', () => {
    component.initialFormData = {
      ...CASES_CREATE_CASEFILE_APPLICANT_INDIVIDUAL_MOCKS.validFormData,
      create_casefile_applicant_individual_aliases: [{ firstNames: '', lastName: '' }],
    };
    const unsavedChangesSpy = vi.spyOn(component['unsavedChanges'], 'emit');
    fixture.detectChanges();
    (fixture.nativeElement.querySelector('#returnToCaseDetails') as HTMLButtonElement).click();

    expect(component.formErrorSummaryMessage).toContainEqual({
      fieldId: 'create_casefile_applicant_individual_alias_first_names_0',
      message: 'Enter alias first name(s)',
    });
    unsavedChangesSpy.mockClear();

    const addAliasesCheckbox = fixture.nativeElement.querySelector(
      '#create_casefile_applicant_individual_add_aliases',
    ) as HTMLInputElement;
    addAliasesCheckbox.click();

    expect(addAliasesCheckbox.checked).toBe(false);
    expect(component.aliasControls).toHaveLength(0);
    expect(component.form.controls['create_casefile_applicant_individual_aliases'].value).toEqual([]);
    expect(component.form.dirty).toBe(true);
    expect(unsavedChangesSpy).toHaveBeenCalledWith(true);
    expect(
      component.formErrorSummaryMessage.some((error: { fieldId: string }) =>
        error.fieldId.startsWith('create_casefile_applicant_individual_alias_'),
      ),
    ).toBe(false);
    expect(
      component.formErrors.some((error: { fieldId: string }) =>
        error.fieldId.startsWith('create_casefile_applicant_individual_alias_'),
      ),
    ).toBe(false);
  });

  it('emits dirty state after a rendered core field edit', () => {
    const unsavedChangesSpy = vi.spyOn(component['unsavedChanges'], 'emit');
    fixture.detectChanges();
    const titleInput = fixture.nativeElement.querySelector(
      '#create_casefile_applicant_individual_title',
    ) as HTMLInputElement;

    titleInput.value = 'Dr';
    titleInput.dispatchEvent(new Event('input', { bubbles: true }));

    expect(component.form.dirty).toBe(true);
    expect(unsavedChangesSpy).toHaveBeenCalledWith(true);
  });

  it('retains invalid rendered values and shows ordered inline and summary errors from the rendered Return button', () => {
    const formSubmitSpy = vi.spyOn(component['formSubmit'], 'emit');
    fixture.detectChanges();
    const enteredValues = {
      create_casefile_applicant_individual_first_names: '   ',
      create_casefile_applicant_individual_last_name: 'L'.repeat(51),
      create_casefile_applicant_individual_date_of_birth: '01/01/2999',
      create_casefile_applicant_individual_main_email_address: 'invalid',
      create_casefile_applicant_individual_address_line_1: '\t',
    } as const;
    const renderedInputs = Object.fromEntries(
      Object.entries(enteredValues).map(([controlName, value]) => [
        controlName,
        setRenderedInputValue(controlName, value),
      ]),
    );

    (fixture.nativeElement.querySelector('#returnToCaseDetails') as HTMLButtonElement).click();

    expect(component.formErrorSummaryMessage).toEqual([
      { fieldId: 'create_casefile_applicant_individual_first_names', message: 'Enter applicant’s first name(s)' },
      {
        fieldId: 'create_casefile_applicant_individual_last_name',
        message: 'Last name must be 50 characters or fewer',
      },
      { fieldId: 'create_casefile_applicant_individual_date_of_birth', message: 'Date must be in the past' },
      {
        fieldId: 'create_casefile_applicant_individual_main_email_address',
        message: 'Enter an email address in the correct format, like name@example.com',
      },
      { fieldId: 'create_casefile_applicant_individual_address_line_1', message: 'Enter an address' },
      { fieldId: 'create_casefile_applicant_individual_country_id', message: 'Select a country' },
      { fieldId: 'create_casefile_applicant_individual_bank_type', message: 'Select an option' },
    ]);
    expect(formSubmitSpy).not.toHaveBeenCalled();
    for (const [controlName, value] of Object.entries(enteredValues)) {
      expect(component.form.get(controlName)?.value).toBe(value);
      expect((renderedInputs[controlName] as HTMLInputElement).value).toBe(value);
      const message = component.formErrorSummaryMessage.find((error) => error.fieldId === controlName)?.message;
      expect(fixture.nativeElement.querySelector(`#${controlName}-error-message`)?.textContent).toContain(message);
    }
    expect(
      fixture.nativeElement.querySelector('#create_casefile_applicant_individual_country_id-autocomplete-error-message')
        ?.textContent,
    ).toContain('Select a country');
    expect(fixture.nativeElement.querySelector('.govuk-error-summary__title')?.textContent).toContain(
      'There is a problem',
    );
    expect(document.activeElement).toBe(fixture.nativeElement.querySelector('.govuk-error-summary'));
  });

  it('uses identical inline and summary copy for date, email and length errors', () => {
    component.initialFormData = {
      ...CASES_CREATE_CASEFILE_APPLICANT_INDIVIDUAL_MOCKS.validFormData,
      create_casefile_applicant_individual_title: 'T'.repeat(21),
      create_casefile_applicant_individual_date_of_birth: '01/01/2999',
      create_casefile_applicant_individual_main_email_address: 'invalid',
      create_casefile_applicant_individual_main_telephone_number: '1'.repeat(36),
    };
    fixture.detectChanges();

    (fixture.nativeElement.querySelector('#returnToCaseDetails') as HTMLButtonElement).click();

    const expectedMessages = {
      create_casefile_applicant_individual_title: 'Title must be 20 characters or fewer',
      create_casefile_applicant_individual_date_of_birth: 'Date must be in the past',
      create_casefile_applicant_individual_main_email_address:
        'Enter an email address in the correct format, like name@example.com',
      create_casefile_applicant_individual_main_telephone_number:
        'Main telephone number must be 35 characters or fewer',
    } as const;

    for (const [controlName, message] of Object.entries(expectedMessages)) {
      expect(component.formControlErrorMessages[controlName]).toBe(message);
      expect(component.formErrorSummaryMessage).toContainEqual({ fieldId: controlName, message });
      expect(fixture.nativeElement.querySelector(`#${controlName}-error-message`)?.textContent).toContain(message);
    }
  });

  it('uppercases the rendered surname, postal code and UK payment reference in submitted form data', () => {
    component.initialFormData = CASES_CREATE_CASEFILE_APPLICANT_INDIVIDUAL_MOCKS.validFormData;
    const formSubmitSpy = vi.spyOn(component['formSubmit'], 'emit');
    fixture.detectChanges();
    const uppercaseValues = {
      create_casefile_applicant_individual_last_name: ['o’example-smith', 'O’EXAMPLE-SMITH'],
      create_casefile_applicant_individual_postal_or_zip_code: ['ab1 2cd', 'AB1 2CD'],
      create_casefile_applicant_individual_uk_bank_payment_reference: ['pay-Ab12', 'PAY-AB12'],
    } as const;
    const unchangedValues = {
      create_casefile_applicant_individual_title: 'Dr',
      create_casefile_applicant_individual_first_names: 'Example First',
      create_casefile_applicant_individual_main_email_address: 'Mixed.Case@example.com',
      create_casefile_applicant_individual_address_line_1: '1 Mixed Street',
      create_casefile_applicant_individual_uk_bank_name_on_account: 'Example Account',
    } as const;
    for (const [controlName, [entered, expected]] of Object.entries(uppercaseValues)) {
      expect(setRenderedInputValue(controlName, entered).value).toBe(expected);
      expect(component.form.get(controlName)?.value).toBe(expected);
    }
    for (const [controlName, value] of Object.entries(unchangedValues)) {
      expect(setRenderedInputValue(controlName, value).value).toBe(value);
      expect(component.form.get(controlName)?.value).toBe(value);
    }

    (fixture.nativeElement.querySelector('#returnToCaseDetails') as HTMLButtonElement).click();

    expect(formSubmitSpy).toHaveBeenCalledWith({
      formData: {
        ...CASES_CREATE_CASEFILE_APPLICANT_INDIVIDUAL_MOCKS.validFormData,
        ...unchangedValues,
        create_casefile_applicant_individual_last_name: 'O’EXAMPLE-SMITH',
        create_casefile_applicant_individual_postal_or_zip_code: 'AB1 2CD',
        create_casefile_applicant_individual_uk_bank_payment_reference: 'PAY-AB12',
      },
      nestedFlow: false,
    });
  });

  it('uppercases every dynamically added alias surname and emits canonical alias rows', () => {
    component.initialFormData = {
      ...CASES_CREATE_CASEFILE_APPLICANT_INDIVIDUAL_MOCKS.validFormData,
      create_casefile_applicant_individual_add_aliases: false,
      create_casefile_applicant_individual_aliases: [],
    };
    const formSubmitSpy = vi.spyOn(component['formSubmit'], 'emit');
    fixture.detectChanges();
    (
      fixture.nativeElement.querySelector('#create_casefile_applicant_individual_add_aliases') as HTMLInputElement
    ).click();
    fixture.detectChanges();
    for (let index = 1; index < 5; index += 1) {
      (fixture.nativeElement.querySelector('#addApplicantAlias') as HTMLButtonElement).click();
      fixture.detectChanges();
    }
    for (let index = 0; index < 5; index += 1) {
      expect(
        setRenderedInputValue(`create_casefile_applicant_individual_alias_first_names_${index}`, 'Alias First').value,
      ).toBe('Alias First');
      expect(
        setRenderedInputValue(`create_casefile_applicant_individual_alias_last_name_${index}`, `alias-${index}`).value,
      ).toBe(`ALIAS-${index}`);
    }

    (fixture.nativeElement.querySelector('#returnToCaseDetails') as HTMLButtonElement).click();

    expect(formSubmitSpy).toHaveBeenCalledWith({
      formData: {
        ...CASES_CREATE_CASEFILE_APPLICANT_INDIVIDUAL_MOCKS.validFormData,
        create_casefile_applicant_individual_aliases: Array.from({ length: 5 }, (_, index) => ({
          firstNames: 'Alias First',
          lastName: `ALIAS-${index}`,
        })),
      },
      nestedFlow: false,
    });
  });

  it('uppercases the rendered non-UK payment reference without changing account or bank names', () => {
    component.initialFormData = {
      ...CASES_CREATE_CASEFILE_APPLICANT_INDIVIDUAL_MOCKS.validFormData,
      create_casefile_applicant_individual_bank_type: CASES_APPLICANT_BANK_TYPES.NON_UK,
      create_casefile_applicant_individual_uk_bank_name_on_account: null,
      create_casefile_applicant_individual_uk_bank_sort_code: null,
      create_casefile_applicant_individual_uk_bank_account_number: null,
      create_casefile_applicant_individual_uk_bank_payment_reference: null,
      create_casefile_applicant_individual_non_uk_bank_name_on_account: 'Example Account',
      create_casefile_applicant_individual_non_uk_bank_bic_swift_code: 'EXAMGB2L',
      create_casefile_applicant_individual_non_uk_bank_payment_reference: 'PAY-1',
    };
    const formSubmitSpy = vi.spyOn(component['formSubmit'], 'emit');
    fixture.detectChanges();

    expect(
      setRenderedInputValue('create_casefile_applicant_individual_non_uk_bank_payment_reference', 'ref-Ab12').value,
    ).toBe('REF-AB12');
    expect(
      setRenderedInputValue('create_casefile_applicant_individual_non_uk_bank_name_on_account', 'Mixed Account').value,
    ).toBe('Mixed Account');
    expect(setRenderedInputValue('create_casefile_applicant_individual_non_uk_bank_name', 'Mixed Bank').value).toBe(
      'Mixed Bank',
    );
    (fixture.nativeElement.querySelector('#returnToCaseDetails') as HTMLButtonElement).click();

    expect(formSubmitSpy).toHaveBeenCalledWith({
      formData: {
        ...component.initialFormData,
        create_casefile_applicant_individual_non_uk_bank_payment_reference: 'REF-AB12',
        create_casefile_applicant_individual_non_uk_bank_name_on_account: 'Mixed Account',
        create_casefile_applicant_individual_non_uk_bank_name: 'Mixed Bank',
      },
      nestedFlow: false,
    });
  });

  it('emits canonical alias rows and every raw control when valid Return is selected', () => {
    component.initialFormData = CASES_CREATE_CASEFILE_APPLICANT_INDIVIDUAL_MOCKS.validFormData;
    const formSubmitSpy = vi.spyOn(component['formSubmit'], 'emit');
    fixture.detectChanges();

    (fixture.nativeElement.querySelector('#returnToCaseDetails') as HTMLButtonElement).click();

    expect(formSubmitSpy).toHaveBeenCalledWith({
      formData: CASES_CREATE_CASEFILE_APPLICANT_INDIVIDUAL_MOCKS.validFormData,
      nestedFlow: false,
    });
  });

  it('emits Cancel through the shared link', () => {
    const cancelSpy = vi.spyOn(component.cancel, 'emit');
    fixture.detectChanges();

    (fixture.nativeElement.querySelector('#cancelApplicantDetails a') as HTMLAnchorElement).click();

    expect(cancelSpy).toHaveBeenCalledOnce();
  });

  it('passes the applicant date of birth control to the age display', () => {
    fixture.detectChanges();

    const age = fixture.debugElement.query(By.directive(CasesDateOfBirthAgeComponent))
      .componentInstance as CasesDateOfBirthAgeComponent;
    expect(age.control).toBe(component.form.controls.create_casefile_applicant_individual_date_of_birth);
  });

  it('renders the alias conditional as a sibling of its checkbox component', () => {
    fixture.detectChanges();
    component.form.controls.create_casefile_applicant_individual_add_aliases.setValue(true);
    fixture.detectChanges();

    const checkbox = fixture.nativeElement.querySelector(
      '#create_casefile_applicant_individual_add_aliases',
    ) as HTMLInputElement;
    const checkboxHost = checkbox.closest('opal-lib-govuk-checkboxes') as HTMLElement;
    const conditional = fixture.nativeElement.querySelector('#applicantAliasesConditional-conditional') as HTMLElement;
    expect(checkbox.getAttribute('data-aria-controls')).toBe(conditional.id);
    expect(checkboxHost.nextElementSibling).toBe(conditional);
    expect(conditional.closest('opal-lib-govuk-checkboxes')).toBeNull();
  });
  it('keeps a restored text edit dirty in Create Case File', () => {
    const field = component.fieldNames.firstNames;
    component.initialFormData = { ...component.initialFormData, [field]: 'ORIGINAL' };
    fixture.detectChanges();
    const unsaved = vi.spyOn(component['unsavedChanges'], 'emit');
    const input = fixture.nativeElement.querySelector('#' + field) as HTMLInputElement;
    for (const value of ['EDIT', 'ORIGINAL']) {
      input.value = value;
      input.dispatchEvent(new Event('input', { bubbles: true }));
      expect(component.form.get(field)!.value).toBe(value);
      expect(unsaved).toHaveBeenLastCalledWith(true);
    }
    expect(component.form.dirty).toBe(true);
  });

  describe('account mode preserves creation defaults', () => {
    const prefix = 'create_casefile_applicant_individual_';
    function account(bankingVisible = true): void {
      fixture.componentRef.setInput('context', {
        kind: 'account',
        caption: 'Synthetic account',
        age: 0,
        bankingVisible,
        unavailableCountries: { main: { id: 999, name: null } },
      });
    }
    const validUk = CASES_CREATE_CASEFILE_APPLICANT_INDIVIDUAL_MOCKS.validFormData;

    it('keeps invalid edits and whitespace until both fields are restored', () => {
      account();
      component.initialFormData = validUk;
      fixture.detectChanges();
      const unsaved = vi.spyOn(component['unsavedChanges'], 'emit');
      const { firstNames, otherEmailAddress } = component.fieldNames;
      setRenderedInputValue(firstNames, '');
      expect(component.form.controls[firstNames].invalid).toBe(true);
      expect(unsaved).toHaveBeenLastCalledWith(true);
      setRenderedInputValue(otherEmailAddress, ' ');
      setRenderedInputValue(firstNames, validUk[firstNames]!);
      expect(unsaved).toHaveBeenLastCalledWith(true);
      setRenderedInputValue(otherEmailAddress, '');
      expect(unsaved).toHaveBeenLastCalledWith(false);
      expect(component.form.dirty).toBe(true);
    });

    it('keeps the edited name during a single pending Save and compares with the original on release', () => {
      account();
      component.initialFormData = validUk;
      fixture.detectChanges();
      const unsaved = vi.spyOn(component['unsavedChanges'], 'emit');
      const submit = vi.spyOn(component['formSubmit'], 'emit');
      const firstNames = component.fieldNames.firstNames;
      setRenderedInputValue(firstNames, 'Changed');
      component.handleFormSubmit(new SubmitEvent('submit'));
      expect(submit).toHaveBeenCalledOnce();
      expect(unsaved).toHaveBeenLastCalledWith(true);
      fixture.componentRef.setInput('pending', true);
      fixture.detectChanges();
      component.handleFormSubmit(new SubmitEvent('submit'));
      expect(submit).toHaveBeenCalledOnce();
      fixture.componentRef.setInput('pending', false);
      fixture.detectChanges();
      expect(component.form.controls[firstNames].value).toBe('Changed');
      expect(unsaved).toHaveBeenLastCalledWith(true);
      setRenderedInputValue(firstNames, validUk[firstNames]!);
      expect(unsaved).toHaveBeenLastCalledWith(false);
    });

    it('restores the calendar date and compares restriction details after a checkbox reset', () => {
      account();
      component.initialFormData = validUk;
      fixture.detectChanges();
      const { dateOfBirth, restrictedInformation, restrictedInformationReason } = component.fieldNames;
      const unsaved = vi.spyOn(component['unsavedChanges'], 'emit');
      const picker = fixture.debugElement.query(By.directive(MojDatePickerComponent));
      picker.triggerEventHandler('dateChange', '01/02/1990');
      expect(unsaved).toHaveBeenLastCalledWith(true);
      picker.triggerEventHandler('dateChange', validUk[dateOfBirth]);
      expect(unsaved).toHaveBeenLastCalledWith(false);
      component.form.controls[restrictedInformation].setValue(true);
      component.form.controls[restrictedInformationReason].setValue('Example');
      expect(unsaved).toHaveBeenLastCalledWith(true);
      component.form.controls[restrictedInformation].setValue(false);
      expect(component.form.controls[restrictedInformationReason].disabled).toBe(true);
      expect(unsaved).toHaveBeenLastCalledWith(false);
    });

    it('compares confirmed main countries and the rendered third-party select independently', () => {
      account();
      const { sendCorrespondenceToThirdParty, thirdPartyCountryId } = component.fieldNames;
      component.initialFormData = { ...validUk, [sendCorrespondenceToThirdParty]: true, [thirdPartyCountryId]: 1 };
      fixture.detectChanges();
      const unsaved = vi.spyOn(component['unsavedChanges'], 'emit');
      const chooser = fixture.debugElement.query(
        By.directive(AlphagovAccessibleAutocompleteComponent),
      ).componentInstance;
      chooser.handleOnConfirm('France');
      expect(unsaved).toHaveBeenLastCalledWith(true);
      chooser.handleOnConfirm('United Kingdom');
      expect(unsaved).toHaveBeenLastCalledWith(false);
      const select = fixture.nativeElement.querySelector('#' + thirdPartyCountryId) as HTMLSelectElement;
      select.value = '2';
      select.dispatchEvent(new Event('change'));
      expect(unsaved).toHaveBeenLastCalledWith(true);
      select.value = '1';
      select.dispatchEvent(new Event('change'));
      expect(component.form.controls[thirdPartyCountryId].value).toBe('1');
      expect(unsaved).toHaveBeenLastCalledWith(false);
    });

    it('keeps saved aliases tied to their original order including when names match', () => {
      account();
      const { aliases } = component.fieldNames;
      component.initialFormData = {
        ...validUk,
        [aliases]: [1, 2].map((id) => ({ firstNames: 'Same', lastName: 'EXAMPLE', aliasId: id, sequence: id })),
      };
      fixture.detectChanges();
      const unsaved = vi.spyOn(component['unsavedChanges'], 'emit');
      const rows = component.form.controls[aliases];
      const second = rows.at(1);
      rows.removeAt(1);
      expect(unsaved).toHaveBeenLastCalledWith(true);
      rows.insert(0, second);
      expect(unsaved).toHaveBeenLastCalledWith(true);
      rows.removeAt(0);
      rows.push(second);
      expect(unsaved).toHaveBeenLastCalledWith(false);
    });

    it('distinguishes alias edits, extra blank rows and replacement without a saved ID', () => {
      account();
      const { addAliases, aliases, aliasFirstNames, aliasLastName } = component.fieldNames;
      const saved = { firstNames: 'Synthetic', lastName: 'EXAMPLE', aliasId: 12, sequence: 1 };
      component.initialFormData = { ...validUk, [aliases]: [saved] };
      fixture.detectChanges();
      const unsaved = vi.spyOn(component['unsavedChanges'], 'emit');
      setRenderedInputValue(aliasLastName + '_0', 'changed');
      expect(unsaved).toHaveBeenLastCalledWith(true);
      setRenderedInputValue(aliasLastName + '_0', saved.lastName);
      expect(unsaved).toHaveBeenLastCalledWith(false);
      component.addAlias(1, aliases);
      expect(unsaved).toHaveBeenLastCalledWith(true);
      component.removeAlias(1, aliases);
      expect(unsaved).toHaveBeenLastCalledWith(false);
      component.form.controls[addAliases].setValue(false);
      expect(unsaved).toHaveBeenLastCalledWith(true);
      component.form.controls[addAliases].setValue(true);
      component.form.controls[aliases].at(0).patchValue({
        [aliasFirstNames + '_0']: saved.firstNames,
        [aliasLastName + '_0']: saved.lastName,
      });
      expect(unsaved).toHaveBeenLastCalledWith(true);
    });

    it('counts disabled values after withheld banking has been reset', () => {
      account(false);
      component.initialFormData = validUk;
      fixture.detectChanges();
      const unsaved = vi.spyOn(component['unsavedChanges'], 'emit');
      const sortCode = component.form.controls[component.fieldNames.ukBankSortCode];
      expect(sortCode.disabled).toBe(true);
      expect(sortCode.value).toBeNull();
      sortCode.setValue('123456');
      expect(unsaved).toHaveBeenLastCalledWith(true);
      sortCode.setValue('');
      expect(unsaved).toHaveBeenLastCalledWith(false);
    });

    it('returns to None cleanly after opening the UK bank branch', () => {
      account();
      component.initialFormData = {
        ...emptyFormData,
        [component.fieldNames.bankType]: CASES_APPLICANT_BANK_TYPES.NONE,
      };
      fixture.detectChanges();
      const unsaved = vi.spyOn(component['unsavedChanges'], 'emit');
      selectBankType(CASES_APPLICANT_BANK_TYPES.UK);
      expect(unsaved).toHaveBeenLastCalledWith(true);
      selectBankType(CASES_APPLICANT_BANK_TYPES.NONE);
      expect(unsaved).toHaveBeenLastCalledWith(false);
    });

    it('requires the erased UK details and exact sort code when switching back', () => {
      account();
      component.initialFormData = validUk;
      fixture.detectChanges();
      const unsaved = vi.spyOn(component['unsavedChanges'], 'emit');
      const { ukBankNameOnAccount, ukBankAccountNumber, ukBankPaymentReference, ukBankSortCode } = component.fieldNames;
      selectBankType(CASES_APPLICANT_BANK_TYPES.NONE);
      expect(unsaved).toHaveBeenLastCalledWith(true);
      selectBankType(CASES_APPLICANT_BANK_TYPES.UK);
      expect(unsaved).toHaveBeenLastCalledWith(true);
      component.form.patchValue({
        [ukBankNameOnAccount]: validUk[ukBankNameOnAccount],
        [ukBankAccountNumber]: validUk[ukBankAccountNumber],
        [ukBankPaymentReference]: validUk[ukBankPaymentReference],
        [ukBankSortCode]: validUk[ukBankSortCode]!.replace(/(\d{2})(\d{2})(\d{2})/, '$1-$2-$3'),
      });
      expect(unsaved).toHaveBeenLastCalledWith(true);
      component.form.controls[ukBankSortCode].setValue(validUk[ukBankSortCode]);
      expect(unsaved).toHaveBeenLastCalledWith(false);
    });

    it('withholds banking without validation and explains an unavailable country', () => {
      account(false);
      fixture.detectChanges();
      expect(component.form.get(prefix + 'bank_type')!.disabled).toBe(true);
      expect(fixture.nativeElement.textContent).toContain(
        'You do not have permission to view bank details on this account',
      );
      expect(fixture.nativeElement.querySelector('#' + prefix + 'bank_type')).toBeNull();
      expect(component.mainCountryHint).toBe('The previously selected country is no longer available.');
      const country = component.form.get(prefix + 'country_id')!;
      expect(country.invalid).toBe(true);
      country.setValue(1);
      expect(component.mainCountryHint).toBe('');
      expect(country.valid).toBe(true);
      expect(fixture.nativeElement.querySelector('.govuk-caption-l').textContent).toBe('Synthetic account');
      fixture.componentRef.setInput('pending', true);
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('form').hasAttribute('inert')).toBe(true);
      const emit = vi.spyOn(component['formSubmit'], 'emit');
      component.handleFormSubmit(new Event('submit') as SubmitEvent);
      expect(emit).not.toHaveBeenCalled();
    });
    it('allows both non-UK identifiers blank but validates entered values', () => {
      account();
      fixture.detectChanges();
      component.form.get(prefix + 'bank_type')!.setValue('non-uk');
      const bic = component.form.get(prefix + 'non_uk_bank_bic_swift_code')!;
      const iban = component.form.get(prefix + 'non_uk_bank_iban')!;
      expect(bic.errors).toBeNull();
      expect(iban.errors).toBeNull();
      bic.setValue('invalid');
      iban.setValue('invalid');
      expect(bic.invalid).toBe(true);
      expect(iban.invalid).toBe(true);
    });
  });

  it('uses supplied age, permits today and keeps alias metadata bound to its row', () => {
    component.initialFormData = {
      ...emptyFormData,
      create_casefile_applicant_individual_date_of_birth: '08/06/1982',
      create_casefile_applicant_individual_add_aliases: true,
      create_casefile_applicant_individual_aliases: [
        { firstNames: 'Synthetic', lastName: 'Alias', aliasId: 12, sequence: 3 },
      ],
    };
    fixture.componentRef.setInput('context', {
      kind: 'account',
      caption: 'Synthetic',
      age: 43,
      bankingVisible: false,
      unavailableCountries: { thirdParty: { id: 999, name: 'Unavailable example' } },
    });
    fixture.detectChanges();
    expect(component.accountAge()).toBe(43);
    expect(fixture.nativeElement.querySelector('app-cases-create-casefile-date-of-birth-age')).toBeNull();
    const birth = component.form.controls.create_casefile_applicant_individual_date_of_birth;
    birth.setValue(null);
    expect(component.accountAge()).toBeNull();
    const now = new Date();
    birth.setValue(`${now.getDate()}/${now.getMonth() + 1}/${now.getFullYear()}`);
    expect(birth.valid).toBe(true);
    expect(component.accountAge()).toBeNull();
    birth.setValue('08/06/1982');
    expect(component.accountAge()).toBe(43);
    expect(component.thirdPartyCountryHint).toContain('Unavailable example');
    component.form.controls.create_casefile_applicant_individual_third_party_country_id.setValue(1);
    expect(component.thirdPartyCountryHint).toBe('');
    const controls = component.form.controls;
    controls.create_casefile_applicant_individual_first_names.setValue('Synthetic');
    controls.create_casefile_applicant_individual_last_name.setValue('Example');
    controls.create_casefile_applicant_individual_address_line_1.setValue('1 Example Road');
    controls.create_casefile_applicant_individual_country_id.setValue(1);
    const emit = vi.spyOn(component['formSubmit'], 'emit');
    component.handleFormSubmit(new Event('submit') as SubmitEvent);
    expect(emit).toHaveBeenCalledWith(
      expect.objectContaining({
        formData: expect.objectContaining({
          create_casefile_applicant_individual_aliases: [
            { firstNames: 'Synthetic', lastName: 'Alias', aliasId: 12, sequence: 3 },
          ],
        }),
      }),
    );
    expect(component['formSubmitted']).toBe(false);
  });
  it.each([false, true])(
    'keeps creation policy and validates account-only numeric foreign account numbers: %s',
    (account) => {
      if (account)
        fixture.componentRef.setInput('context', {
          kind: 'account',
          caption: 'Synthetic',
          age: null,
          bankingVisible: true,
          unavailableCountries: {},
        });
      fixture.detectChanges();
      component.form.controls.create_casefile_applicant_individual_bank_type.setValue('non-uk');
      const number = component.form.controls.create_casefile_applicant_individual_non_uk_bank_account_number;
      number.setValue('ABC123');
      expect(number.hasError('nonUkAccountNumberPattern')).toBe(account);
      number.setValue('00123456789012345678');
      expect(number.valid).toBe(true);
      number.setValue('001234567890123456789');
      expect(number.hasError('maxlength')).toBe(true);
    },
  );
});
