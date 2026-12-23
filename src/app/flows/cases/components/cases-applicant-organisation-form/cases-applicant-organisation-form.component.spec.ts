import { AlphagovAccessibleAutocompleteComponent } from '@hmcts/opal-frontend-common/components/alphagov/alphagov-accessible-autocomplete';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { CapitalisationDirective } from '@hmcts/opal-frontend-common/directives/capitalisation';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CasesBankDetailsComponent } from '../cases-bank-details/cases-bank-details.component';
import { CASES_APPLICANT_BANK_TYPES } from '../../constants/cases-applicant-bank-types.constant';
import { CASES_CREATE_CASEFILE_APPLICANT_ORGANISATION_MOCKS } from '../../cases-create-casefile/cases-create-casefile-applicant-organisation/mocks/cases-create-casefile-applicant-organisation.mock';
import { CasesApplicantOrganisationFormComponent } from './cases-applicant-organisation-form.component';

describe('CasesApplicantOrganisationFormComponent', () => {
  let fixture: ComponentFixture<CasesApplicantOrganisationFormComponent>;
  let component: CasesApplicantOrganisationFormComponent;

  const emptyFormData = CASES_CREATE_CASEFILE_APPLICANT_ORGANISATION_MOCKS.emptyFormData;
  const ukBankControlNames = [
    'create_casefile_applicant_organisation_uk_bank_name_on_account',
    'create_casefile_applicant_organisation_uk_bank_sort_code',
    'create_casefile_applicant_organisation_uk_bank_account_number',
    'create_casefile_applicant_organisation_uk_bank_payment_reference',
  ] as const;
  const nonUkBankControlNames = [
    'create_casefile_applicant_organisation_non_uk_bank_name_on_account',
    'create_casefile_applicant_organisation_non_uk_bank_bic_swift_code',
    'create_casefile_applicant_organisation_non_uk_bank_iban',
    'create_casefile_applicant_organisation_non_uk_bank_payment_reference',
    'create_casefile_applicant_organisation_non_uk_bank_name',
    'create_casefile_applicant_organisation_non_uk_bank_branch_sort_code',
    'create_casefile_applicant_organisation_non_uk_bank_account_number',
  ] as const;
  const bankControlNames = [...ukBankControlNames, ...nonUkBankControlNames] as const;

  const expectedFieldErrors = {
    create_casefile_applicant_organisation_name: {
      required: { message: 'Enter organisation name', priority: 1 },
      maxlength: { message: 'Organisation name must be 80 characters or fewer', priority: 3 },
    },
    create_casefile_applicant_organisation_foreign_authority_reference: {
      required: { message: 'Enter a foreign authority reference number', priority: 1 },
      pattern: { message: 'Foreign authority reference must contain letters and numbers only', priority: 2 },
      maxlength: { message: 'Foreign authority reference must be 40 characters or fewer', priority: 3 },
    },
    create_casefile_applicant_organisation_main_email_address: {
      emailPattern: {
        message: 'Enter an email address in the correct format, like name@example.com',
        priority: 2,
      },
      maxlength: { message: 'Main email address must be 76 characters or fewer', priority: 3 },
    },
    create_casefile_applicant_organisation_other_email_address: {
      emailPattern: {
        message: 'Enter an email address in the correct format, like name@example.com',
        priority: 2,
      },
      maxlength: { message: 'Other email address must be 76 characters or fewer', priority: 3 },
    },
    create_casefile_applicant_organisation_main_telephone_number: {
      maxlength: { message: 'Main telephone number must be 35 characters or fewer', priority: 1 },
    },
    create_casefile_applicant_organisation_other_telephone_number: {
      maxlength: { message: 'Other telephone number must be 35 characters or fewer', priority: 1 },
    },
    create_casefile_applicant_organisation_address_line_1: {
      required: { message: 'Enter an address', priority: 1 },
      maxlength: { message: 'Address line 1 must be 30 characters or fewer', priority: 3 },
    },
    create_casefile_applicant_organisation_address_line_2: {
      maxlength: { message: 'Address line 2 must be 30 characters or fewer', priority: 1 },
    },
    create_casefile_applicant_organisation_address_line_3: {
      maxlength: { message: 'Address line 3 must be 30 characters or fewer', priority: 1 },
    },
    create_casefile_applicant_organisation_address_line_4: {
      maxlength: { message: 'Address line 4 must be 30 characters or fewer', priority: 1 },
    },
    create_casefile_applicant_organisation_address_line_5: {
      maxlength: { message: 'Address line 5 must be 30 characters or fewer', priority: 1 },
    },
    create_casefile_applicant_organisation_postal_or_zip_code: {
      maxlength: { message: 'Postal or zip code must be 10 characters or fewer', priority: 1 },
    },
    create_casefile_applicant_organisation_country_id: {
      required: { message: 'Select a country', priority: 1 },
    },
    create_casefile_applicant_organisation_bank_type: {
      required: { message: 'Select an option', priority: 1 },
    },
    create_casefile_applicant_organisation_uk_bank_name_on_account: {
      required: { message: 'Enter name on account', priority: 1 },
      maxlength: { message: 'Name on account must be 18 characters or fewer', priority: 3 },
    },
    create_casefile_applicant_organisation_uk_bank_sort_code: {
      required: { message: 'Enter sort code', priority: 1 },
      ukSortCodePattern: { message: 'Enter correct sort code', priority: 2 },
      ukSortCodeLength: { message: 'Sort code must only contain 6 numbers', priority: 3 },
    },
    create_casefile_applicant_organisation_uk_bank_account_number: {
      required: { message: 'Enter account number', priority: 1 },
      ukAccountNumberPattern: { message: 'Account number must only contain numbers', priority: 2 },
      ukAccountNumberLength: { message: 'Account number must be between 6 and 8 numbers', priority: 3 },
    },
    create_casefile_applicant_organisation_uk_bank_payment_reference: {
      required: { message: 'Enter UK bank account payment reference', priority: 1 },
      maxlength: { message: 'Payment reference must be 18 characters or fewer', priority: 3 },
    },
    create_casefile_applicant_organisation_non_uk_bank_name_on_account: {
      required: { message: 'Enter name on account', priority: 1 },
      maxlength: { message: 'Name on account must be 18 characters or fewer', priority: 3 },
    },
    create_casefile_applicant_organisation_non_uk_bank_bic_swift_code: {
      internationalIdentifierRequired: {
        message: 'Enter either BIC or SWIFT code or IBAN number',
        priority: 2,
      },
      internationalIdentifierPattern: {
        message: 'Enter correct BIC or SWIFT code or IBAN number',
        priority: 2,
      },
    },
    create_casefile_applicant_organisation_non_uk_bank_iban: {
      internationalIdentifierPattern: {
        message: 'Enter correct BIC or SWIFT code or IBAN number',
        priority: 2,
      },
    },
    create_casefile_applicant_organisation_non_uk_bank_payment_reference: {
      required: { message: 'Enter non-UK bank account payment reference', priority: 1 },
      maxlength: { message: 'Payment reference must be 18 characters or fewer', priority: 3 },
    },
    create_casefile_applicant_organisation_non_uk_bank_name: {
      maxlength: { message: 'Bank name must be 100 characters or fewer', priority: 1 },
    },
    create_casefile_applicant_organisation_non_uk_bank_branch_sort_code: {
      branchSortCodePattern: { message: 'Enter correct branch or sort code', priority: 2 },
      branchSortCodeLength: { message: 'Branch or sort code must be 12 numbers or fewer', priority: 3 },
    },
    create_casefile_applicant_organisation_non_uk_bank_account_number: {
      maxlength: { message: 'Account number must be 20 characters or fewer', priority: 1 },
    },
  } as const;

  const createComponent = (): void => {
    fixture = TestBed.createComponent(CasesApplicantOrganisationFormComponent);
    component = fixture.componentInstance;
    component.initialFormData = emptyFormData;
    component.countryAutocompleteItems = [
      { name: 'United Kingdom', value: 826 },
      { name: 'France', value: 250 },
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
        `#create_casefile_applicant_organisation_bank_type-${bankType}`,
      ) as HTMLInputElement
    ).click();
    fixture.detectChanges();
  };

  beforeEach(async () => {
    document.body.classList.add('govuk-frontend-supported', 'js-enabled');
    vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
    Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', {
      configurable: true,
      value: vi.fn(),
    });
    await TestBed.configureTestingModule({
      imports: [CasesApplicantOrganisationFormComponent],
      providers: [provideRouter([])],
    }).compileComponents();

    createComponent();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    Reflect.deleteProperty(HTMLElement.prototype, 'scrollIntoView');
  });

  it('uses canonical, unique identifiers for every form control and error-summary target', () => {
    fixture.detectChanges();
    component.handleFormSubmit(new SubmitEvent('submit'));
    fixture.detectChanges();

    const controls = Array.from(
      fixture.nativeElement.querySelectorAll('input, select, textarea') as NodeListOf<HTMLElement>,
    );
    const ids = controls.map((control) => control.id);
    const names = controls.map((control) => control.getAttribute('name') ?? '');

    expect(ids.every((id) => id.startsWith('create_casefile_applicant_organisation_'))).toBe(true);
    expect(names.every((name) => name.startsWith('create_casefile_applicant_organisation_'))).toBe(true);
    expect(new Set(ids).size).toBe(ids.length);
    for (const controlName of Object.keys(component.form.controls)) {
      expect(names).toContain(controlName);
    }
    for (const error of component.formErrorSummaryMessage) {
      expect(fixture.nativeElement.querySelectorAll(`[id="${error.fieldId}"]`)).toHaveLength(1);
    }
  });

  it('builds every typed control with empty core state and disabled bank branches', () => {
    fixture.detectChanges();

    expect(Object.keys(component.form.controls)).toEqual(Object.keys(emptyFormData));
    expect(component.form.getRawValue()).toEqual(emptyFormData);
    expect(component.form.controls.create_casefile_applicant_organisation_name.hasError('required')).toBe(true);
    expect(
      component.form.controls.create_casefile_applicant_organisation_foreign_authority_reference.hasError('required'),
    ).toBe(true);
    expect(component.form.controls.create_casefile_applicant_organisation_address_line_1.hasError('required')).toBe(
      true,
    );
    expect(component.form.controls.create_casefile_applicant_organisation_country_id.hasError('required')).toBe(true);
    expect(component.form.controls.create_casefile_applicant_organisation_bank_type.hasError('required')).toBe(true);
    for (const controlName of bankControlNames) {
      expect(component.form.controls[controlName].disabled).toBe(true);
      expect(component.form.controls[controlName].validator).toBeNull();
    }
    expect(component.form.pristine).toBe(true);
  });

  it('passes the original form and organisation bank layout to the shared Bank details section', () => {
    fixture.detectChanges();

    const bankDetails = fixture.debugElement.query(By.directive(CasesBankDetailsComponent))
      .componentInstance as CasesBankDetailsComponent;
    expect(bankDetails.form).toBe(component.form);
    expect(bankDetails.formControlErrorMessages).toBe(component.formControlErrorMessages);
    expect(bankDetails.fieldNames).toEqual({
      bankType: 'create_casefile_applicant_organisation_bank_type',
      ukNameOnAccount: 'create_casefile_applicant_organisation_uk_bank_name_on_account',
      ukSortCode: 'create_casefile_applicant_organisation_uk_bank_sort_code',
      ukAccountNumber: 'create_casefile_applicant_organisation_uk_bank_account_number',
      ukPaymentReference: 'create_casefile_applicant_organisation_uk_bank_payment_reference',
      nonUkNameOnAccount: 'create_casefile_applicant_organisation_non_uk_bank_name_on_account',
      nonUkAccountNumber: 'create_casefile_applicant_organisation_non_uk_bank_account_number',
      nonUkPaymentReference: 'create_casefile_applicant_organisation_non_uk_bank_payment_reference',
      nonUkBicSwiftCode: 'create_casefile_applicant_organisation_non_uk_bank_bic_swift_code',
      nonUkIban: 'create_casefile_applicant_organisation_non_uk_bank_iban',
      nonUkBankName: 'create_casefile_applicant_organisation_non_uk_bank_name',
      nonUkBranchSortCode: 'create_casefile_applicant_organisation_non_uk_bank_branch_sort_code',
    });
    expect(bankDetails.bankOptions).toBe(component.bankOptions);
    expect(bankDetails.bankTypes).toBe(component.bankTypes);
    expect(bankDetails.ukBankConditionalId).toBe('applicantUkBankConditional');
    expect(bankDetails.nonUkBankConditionalId).toBe('applicantNonUkBankConditional');
    expect(bankDetails.layout).toEqual({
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
    });

    const bankHeading = Array.from(fixture.nativeElement.querySelectorAll('h2') as NodeListOf<HTMLHeadingElement>).find(
      (heading) => heading.textContent?.trim() === 'Bank details',
    );
    expect(bankHeading?.closest('legend')).not.toBeNull();
    expect(
      Array.from(
        fixture.nativeElement.querySelectorAll('#applicantNonUkBankConditional input') as NodeListOf<HTMLInputElement>,
      ).map(({ id }) => id),
    ).toEqual([
      'create_casefile_applicant_organisation_non_uk_bank_name_on_account',
      'create_casefile_applicant_organisation_non_uk_bank_bic_swift_code',
      'create_casefile_applicant_organisation_non_uk_bank_iban',
      'create_casefile_applicant_organisation_non_uk_bank_payment_reference',
      'create_casefile_applicant_organisation_non_uk_bank_name',
      'create_casefile_applicant_organisation_non_uk_bank_branch_sort_code',
      'create_casefile_applicant_organisation_non_uk_bank_account_number',
    ]);
  });

  it('renders the complete control set in the approved DOM order', async () => {
    fixture.detectChanges();
    await vi.waitFor(() => {
      expect(
        fixture.nativeElement.querySelector('#create_casefile_applicant_organisation_country_id-autocomplete'),
      ).not.toBeNull();
    });

    const renderedControlIds = Array.from(
      fixture.nativeElement.querySelectorAll(
        'form input:not([type="hidden"]):not(:disabled), form button, form opal-lib-govuk-cancel-link',
      ),
    ).map((control) => (control as HTMLElement).id);
    expect(renderedControlIds).toEqual([
      'create_casefile_applicant_organisation_name',
      'create_casefile_applicant_organisation_foreign_authority_reference',
      'create_casefile_applicant_organisation_main_email_address',
      'create_casefile_applicant_organisation_other_email_address',
      'create_casefile_applicant_organisation_main_telephone_number',
      'create_casefile_applicant_organisation_other_telephone_number',
      'create_casefile_applicant_organisation_address_line_1',
      'create_casefile_applicant_organisation_address_line_2',
      'create_casefile_applicant_organisation_address_line_3',
      'create_casefile_applicant_organisation_address_line_4',
      'create_casefile_applicant_organisation_address_line_5',
      'create_casefile_applicant_organisation_postal_or_zip_code',
      'create_casefile_applicant_organisation_country_id-autocomplete',
      'create_casefile_applicant_organisation_bank_type-uk',
      'create_casefile_applicant_organisation_bank_type-non-uk',
      'create_casefile_applicant_organisation_bank_type-none',
      'returnToCaseDetails',
      'cancelApplicantDetails',
    ]);

    const headingElements = Array.from(
      fixture.nativeElement.querySelectorAll('h1, fieldset > legend h2') as NodeListOf<HTMLElement>,
    );
    expect(headingElements.map((element) => element.textContent?.trim())).toEqual([
      'Applicant details',
      'Contact details',
      'Address',
      'Bank details',
    ]);
    expect(fixture.nativeElement.querySelectorAll('h1')).toHaveLength(1);
  });

  it('hydrates every Organisation, contact, address and selected bank value before first render', async () => {
    component.initialFormData = CASES_CREATE_CASEFILE_APPLICANT_ORGANISATION_MOCKS.validNonUkFormData;

    fixture.detectChanges();
    await vi.waitFor(() => {
      expect(
        fixture.nativeElement.querySelector('#create_casefile_applicant_organisation_country_id-autocomplete'),
      ).not.toBeNull();
    });

    expect(component.form.getRawValue()).toEqual(CASES_CREATE_CASEFILE_APPLICANT_ORGANISATION_MOCKS.validNonUkFormData);
    for (const [controlName, value] of Object.entries(
      CASES_CREATE_CASEFILE_APPLICANT_ORGANISATION_MOCKS.validNonUkFormData,
    )) {
      expect(component.form.get(controlName)?.value).toBe(value);
    }
    expect(
      (fixture.nativeElement.querySelector('#create_casefile_applicant_organisation_name') as HTMLInputElement).value,
    ).toBe('Example Organisation');
    expect(
      (
        fixture.nativeElement.querySelector(
          '#create_casefile_applicant_organisation_country_id-autocomplete',
        ) as HTMLInputElement
      ).value,
    ).toBe('United Kingdom');
    expect(
      (
        fixture.nativeElement.querySelector(
          '#create_casefile_applicant_organisation_bank_type-non-uk',
        ) as HTMLInputElement
      ).checked,
    ).toBe(true);
    expect(component.form.pristine).toBe(true);
  });

  it('enforces trimmed required, maximum-length and email validation while allowing telephone punctuation and letters', () => {
    fixture.detectChanges();

    expect(component['fieldErrors']).toEqual(expectedFieldErrors);
    component.form.controls.create_casefile_applicant_organisation_name.setValue('   ');
    component.form.controls.create_casefile_applicant_organisation_foreign_authority_reference.setValue('\t');
    component.form.controls.create_casefile_applicant_organisation_address_line_1.setValue('\n');
    expect(component.form.controls.create_casefile_applicant_organisation_name.hasError('required')).toBe(true);
    expect(
      component.form.controls.create_casefile_applicant_organisation_foreign_authority_reference.hasError('required'),
    ).toBe(true);
    expect(component.form.controls.create_casefile_applicant_organisation_address_line_1.hasError('required')).toBe(
      true,
    );

    const maximumLengths = {
      create_casefile_applicant_organisation_name: 80,
      create_casefile_applicant_organisation_foreign_authority_reference: 40,
      create_casefile_applicant_organisation_main_email_address: 76,
      create_casefile_applicant_organisation_other_email_address: 76,
      create_casefile_applicant_organisation_main_telephone_number: 35,
      create_casefile_applicant_organisation_other_telephone_number: 35,
      create_casefile_applicant_organisation_address_line_1: 30,
      create_casefile_applicant_organisation_address_line_2: 30,
      create_casefile_applicant_organisation_address_line_3: 30,
      create_casefile_applicant_organisation_address_line_4: 30,
      create_casefile_applicant_organisation_address_line_5: 30,
      create_casefile_applicant_organisation_postal_or_zip_code: 10,
    } as const;
    for (const controlName of Object.keys(maximumLengths) as Array<keyof typeof maximumLengths>) {
      component.form.controls[controlName].setValue('X'.repeat(maximumLengths[controlName] + 1));
      expect(component.form.controls[controlName].hasError('maxlength')).toBe(true);
    }

    component.form.controls.create_casefile_applicant_organisation_main_email_address.setValue('invalid');
    component.form.controls.create_casefile_applicant_organisation_other_email_address.setValue('also-invalid');
    expect(
      component.form.controls.create_casefile_applicant_organisation_main_email_address.hasError('emailPattern'),
    ).toBe(true);
    expect(
      component.form.controls.create_casefile_applicant_organisation_other_email_address.hasError('emailPattern'),
    ).toBe(true);
    component.form.controls.create_casefile_applicant_organisation_main_telephone_number.setValue(
      'International + EXT x12',
    );
    component.form.controls.create_casefile_applicant_organisation_other_telephone_number.setValue('(020) CALL-US');
    expect(component.form.controls.create_casefile_applicant_organisation_main_telephone_number.errors).toBeNull();
    expect(component.form.controls.create_casefile_applicant_organisation_other_telephone_number.errors).toBeNull();
  });

  it('accepts only Country IDs present in countryAutocompleteItems', () => {
    component.initialFormData = {
      ...CASES_CREATE_CASEFILE_APPLICANT_ORGANISATION_MOCKS.validNoneFormData,
      create_casefile_applicant_organisation_country_id: 999,
    };
    fixture.detectChanges();

    expect(component.form.controls.create_casefile_applicant_organisation_country_id.value).toBe(999);
    expect(component.form.controls.create_casefile_applicant_organisation_country_id.hasError('required')).toBe(true);
    component.form.controls.create_casefile_applicant_organisation_country_id.setValue(250);
    expect(component.form.controls.create_casefile_applicant_organisation_country_id.errors).toBeNull();
    component.form.controls.create_casefile_applicant_organisation_country_id.setValue(null);
    expect(component.form.controls.create_casefile_applicant_organisation_country_id.hasError('required')).toBe(true);
  });

  it('renders one required bank radio group with the three shared options and accessible conditional associations', () => {
    fixture.detectChanges();

    const bankFieldset = fixture.nativeElement.querySelector(
      '#create_casefile_applicant_organisation_bank_type',
    ) as HTMLFieldSetElement;
    const radios = Array.from(bankFieldset.querySelectorAll<HTMLInputElement>('input[type="radio"]'));
    const labels = Array.from(bankFieldset.querySelectorAll('.govuk-radios__label')).map((label) =>
      label.textContent?.trim(),
    );
    expect(radios.map((radio) => radio.value)).toEqual(['uk', 'non-uk', 'none']);
    expect(labels).toEqual(['UK bank account', 'Non-UK bank account', 'None or not applicable']);
    expect(bankFieldset.querySelector('.govuk-fieldset__legend')?.textContent?.trim()).toBe('Select bank account type');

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
        `#create_casefile_applicant_organisation_bank_type-${bankType}`,
      ) as HTMLInputElement;
      const conditional = fixture.nativeElement.querySelector(`#${conditionalId}`) as HTMLDivElement;
      const descriptionId = `create_casefile_applicant_organisation_bank_type-${bankType}-description`;
      expect(radio.getAttribute('aria-controls')).toBe(conditionalId);
      expect(radio.getAttribute('aria-describedby')).toBe(descriptionId);
      expect(radio.hasAttribute('aria-expanded')).toBe(false);
      expect(radio.hasAttribute('tabindex')).toBe(false);
      expect(fixture.nativeElement.querySelector(`#${descriptionId}`).textContent?.trim()).toBe(description);
      expect(radio.closest('.govuk-radios__item')?.nextElementSibling).toBe(conditional);
      expect(conditional.classList.contains('govuk-radios__conditional--hidden')).toBe(true);
    }

    const noneRadio = fixture.nativeElement.querySelector(
      '#create_casefile_applicant_organisation_bank_type-none',
    ) as HTMLInputElement;
    expect(noneRadio.hasAttribute('aria-controls')).toBe(false);
    expect(noneRadio.hasAttribute('aria-describedby')).toBe(false);
    expect(noneRadio.hasAttribute('aria-expanded')).toBe(false);
    (fixture.nativeElement.querySelector('#returnToCaseDetails') as HTMLButtonElement).click();
    expect(component.form.controls.create_casefile_applicant_organisation_bank_type.hasError('required')).toBe(true);
    expect(component.formErrorSummaryMessage).toContainEqual({
      fieldId: 'create_casefile_applicant_organisation_bank_type',
      message: 'Select an option',
    });
    expect(bankFieldset.getAttribute('aria-describedby')).toBe(
      'create_casefile_applicant_organisation_bank_type-error-message',
    );
  });

  it('enables and validates only the UK branch', () => {
    component.initialFormData = CASES_CREATE_CASEFILE_APPLICANT_ORGANISATION_MOCKS.validNoneFormData;
    fixture.detectChanges();

    selectBankType(CASES_APPLICANT_BANK_TYPES.UK);

    for (const controlName of ukBankControlNames) {
      expect(component.form.controls[controlName].enabled).toBe(true);
      expect(component.form.controls[controlName].hasError('required')).toBe(true);
      expect((fixture.nativeElement.querySelector(`#${controlName}`) as HTMLInputElement).disabled).toBe(false);
    }
    for (const controlName of nonUkBankControlNames) {
      expect(component.form.controls[controlName].disabled).toBe(true);
      expect((fixture.nativeElement.querySelector(`#${controlName}`) as HTMLInputElement).disabled).toBe(true);
    }
    const ukReveal = fixture.nativeElement.querySelector('#applicantUkBankConditional') as HTMLDivElement;
    expect(Array.from(ukReveal.querySelectorAll('input')).map((input) => input.id)).toEqual(ukBankControlNames);
    expect(ukReveal.classList.contains('govuk-radios__conditional--hidden')).toBe(false);

    component.form.controls.create_casefile_applicant_organisation_uk_bank_name_on_account.setValue('Account holder');
    component.form.controls.create_casefile_applicant_organisation_uk_bank_payment_reference.setValue('PAY-001');
    component.form.controls.create_casefile_applicant_organisation_uk_bank_sort_code.setValue('11 22 33');
    expect(
      component.form.controls.create_casefile_applicant_organisation_uk_bank_sort_code.hasError('ukSortCodePattern'),
    ).toBe(true);
    component.form.controls.create_casefile_applicant_organisation_uk_bank_sort_code.setValue('12345');
    expect(
      component.form.controls.create_casefile_applicant_organisation_uk_bank_sort_code.hasError('ukSortCodeLength'),
    ).toBe(true);
    component.form.controls.create_casefile_applicant_organisation_uk_bank_account_number.setValue('12345A');
    expect(
      component.form.controls.create_casefile_applicant_organisation_uk_bank_account_number.hasError(
        'ukAccountNumberPattern',
      ),
    ).toBe(true);
    component.form.controls.create_casefile_applicant_organisation_uk_bank_account_number.setValue('12345');
    expect(
      component.form.controls.create_casefile_applicant_organisation_uk_bank_account_number.hasError(
        'ukAccountNumberLength',
      ),
    ).toBe(true);

    component.form.controls.create_casefile_applicant_organisation_uk_bank_sort_code.setValue('11-22-33');
    component.form.controls.create_casefile_applicant_organisation_uk_bank_account_number.setValue('123456');
    expect(component.form.controls.create_casefile_applicant_organisation_uk_bank_sort_code.errors).toBeNull();
    expect(component.form.controls.create_casefile_applicant_organisation_uk_bank_account_number.errors).toBeNull();
    component.form.controls.create_casefile_applicant_organisation_uk_bank_sort_code.setValue('112233');
    component.form.controls.create_casefile_applicant_organisation_uk_bank_account_number.setValue('12345678');
    expect(component.form.valid).toBe(true);
  });

  it('enables and validates only the non-UK branch by BIC or IBAN', () => {
    component.initialFormData = CASES_CREATE_CASEFILE_APPLICANT_ORGANISATION_MOCKS.validNoneFormData;
    fixture.detectChanges();

    selectBankType(CASES_APPLICANT_BANK_TYPES.NON_UK);

    for (const controlName of ukBankControlNames) {
      expect(component.form.controls[controlName].disabled).toBe(true);
    }
    for (const controlName of nonUkBankControlNames) {
      expect(component.form.controls[controlName].enabled).toBe(true);
    }
    const nonUkReveal = fixture.nativeElement.querySelector('#applicantNonUkBankConditional') as HTMLDivElement;
    expect(Array.from(nonUkReveal.querySelectorAll('input')).map((input) => input.id)).toEqual(nonUkBankControlNames);
    expect(nonUkReveal.classList.contains('govuk-radios__conditional--hidden')).toBe(false);

    const nameOnAccount = component.form.controls.create_casefile_applicant_organisation_non_uk_bank_name_on_account;
    const bic = component.form.controls.create_casefile_applicant_organisation_non_uk_bank_bic_swift_code;
    const iban = component.form.controls.create_casefile_applicant_organisation_non_uk_bank_iban;
    const branchCode = component.form.controls.create_casefile_applicant_organisation_non_uk_bank_branch_sort_code;
    const accountNumber = component.form.controls.create_casefile_applicant_organisation_non_uk_bank_account_number;
    expect(nameOnAccount.hasError('required')).toBe(true);
    expect(bic.hasError('internationalIdentifierRequired')).toBe(true);
    const reference = component.form.controls.create_casefile_applicant_organisation_non_uk_bank_payment_reference;
    expect(reference.hasError('required')).toBe(true);
    component.handleFormSubmit(new SubmitEvent('submit'));
    expect(
      component.formControlErrorMessages['create_casefile_applicant_organisation_non_uk_bank_payment_reference'],
    ).toBe('Enter non-UK bank account payment reference');
    reference.setValue('PAY-9817');
    expect(reference.valid).toBe(true);
    expect(component.form.controls.create_casefile_applicant_organisation_non_uk_bank_name.errors).toBeNull();

    nameOnAccount.setValue('Account holder');
    bic.setValue('EXAMGB2L');
    expect(bic.errors).toBeNull();
    bic.setValue(null);
    iban.setValue('GB29NWBK60161331926819');
    expect(iban.errors).toBeNull();
    expect(bic.errors).toBeNull();
    branchCode.setValue('123A');
    expect(branchCode.hasError('branchSortCodePattern')).toBe(true);
    branchCode.setValue('1'.repeat(13));
    expect(branchCode.hasError('branchSortCodeLength')).toBe(true);
    branchCode.setValue('123456');
    accountNumber.setValue('A'.repeat(21));
    expect(accountNumber.hasError('maxlength')).toBe(true);
    accountNumber.setValue('ACCOUNT-123');
    expect(component.form.valid).toBe(true);
  });

  it('clears disabled branch values, validators, inline errors and summary entries when bank type changes', () => {
    component.initialFormData = CASES_CREATE_CASEFILE_APPLICANT_ORGANISATION_MOCKS.validUkFormData;
    fixture.detectChanges();
    component.form.controls.create_casefile_applicant_organisation_uk_bank_sort_code.setValue('invalid');
    (fixture.nativeElement.querySelector('#returnToCaseDetails') as HTMLButtonElement).click();
    expect(component.formControlErrorMessages['create_casefile_applicant_organisation_uk_bank_sort_code']).toBe(
      'Enter correct sort code',
    );
    expect(component.formErrorSummaryMessage).toContainEqual({
      fieldId: 'create_casefile_applicant_organisation_uk_bank_sort_code',
      message: 'Enter correct sort code',
    });
    expect(
      component.formErrors.some(
        (error) => error.fieldId === 'create_casefile_applicant_organisation_uk_bank_sort_code',
      ),
    ).toBe(true);

    selectBankType(CASES_APPLICANT_BANK_TYPES.NON_UK);

    for (const controlName of ukBankControlNames) {
      const control = component.form.controls[controlName];
      expect(control.disabled).toBe(true);
      expect(control.value).toBeNull();
      expect(control.validator).toBeNull();
      expect(control.errors).toBeNull();
      expect(component.formControlErrorMessages[controlName]).toBeNull();
      expect((fixture.nativeElement.querySelector(`#${controlName}`) as HTMLInputElement).disabled).toBe(true);
    }
    expect(
      component.formErrorSummaryMessage.some((error) =>
        error.fieldId.startsWith('create_casefile_applicant_organisation_uk_bank_'),
      ),
    ).toBe(false);
    expect(
      component.formErrors.some((error) => error.fieldId.startsWith('create_casefile_applicant_organisation_uk_bank_')),
    ).toBe(false);

    component.form.controls.create_casefile_applicant_organisation_non_uk_bank_name_on_account.setValue('   ');
    component.form.controls.create_casefile_applicant_organisation_non_uk_bank_bic_swift_code.setValue('invalid');
    (fixture.nativeElement.querySelector('#returnToCaseDetails') as HTMLButtonElement).click();
    expect(
      component.formControlErrorMessages['create_casefile_applicant_organisation_non_uk_bank_name_on_account'],
    ).toBe('Enter name on account');
    expect(
      component.formErrorSummaryMessage.some((error) =>
        error.fieldId.startsWith('create_casefile_applicant_organisation_non_uk_bank_'),
      ),
    ).toBe(true);
    expect(
      component.formErrors.some((error) =>
        error.fieldId.startsWith('create_casefile_applicant_organisation_non_uk_bank_'),
      ),
    ).toBe(true);

    selectBankType(CASES_APPLICANT_BANK_TYPES.NONE);

    for (const controlName of nonUkBankControlNames) {
      const control = component.form.controls[controlName];
      expect(control.disabled).toBe(true);
      expect(control.value).toBeNull();
      expect(control.validator).toBeNull();
      expect(control.errors).toBeNull();
      expect(component.formControlErrorMessages[controlName]).toBeNull();
      expect((fixture.nativeElement.querySelector(`#${controlName}`) as HTMLInputElement).disabled).toBe(true);
    }
    expect(
      component.formErrorSummaryMessage.some((error) =>
        error.fieldId.startsWith('create_casefile_applicant_organisation_non_uk_bank_'),
      ),
    ).toBe(false);
    expect(
      component.formErrors.some((error) =>
        error.fieldId.startsWith('create_casefile_applicant_organisation_non_uk_bank_'),
      ),
    ).toBe(false);
    expect(component.form.valid).toBe(true);
  });

  it('restores the selected saved bank branch without marking the form dirty', () => {
    component.initialFormData = {
      ...CASES_CREATE_CASEFILE_APPLICANT_ORGANISATION_MOCKS.validNonUkFormData,
      create_casefile_applicant_organisation_non_uk_bank_branch_sort_code: '123456',
    };
    fixture.detectChanges();

    expect(
      (
        fixture.nativeElement.querySelector(
          '#create_casefile_applicant_organisation_bank_type-non-uk',
        ) as HTMLInputElement
      ).checked,
    ).toBe(true);
    expect(component.form.controls.create_casefile_applicant_organisation_non_uk_bank_name_on_account.value).toBe(
      'Example Intl Org',
    );
    expect(component.form.controls.create_casefile_applicant_organisation_non_uk_bank_bic_swift_code.value).toBe(
      'EXAMGB2L',
    );
    expect(component.form.controls.create_casefile_applicant_organisation_non_uk_bank_iban.value).toBe(
      'GB29NWBK60161331926819',
    );
    for (const controlName of nonUkBankControlNames) {
      expect(component.form.controls[controlName].enabled).toBe(true);
    }
    for (const controlName of ukBankControlNames) {
      expect(component.form.controls[controlName].disabled).toBe(true);
    }
    expect(
      (fixture.nativeElement.querySelector('#applicantNonUkBankConditional') as HTMLElement).classList.contains(
        'govuk-radios__conditional--hidden',
      ),
    ).toBe(false);
    expect(component.form.valid).toBe(true);
    expect(component.form.pristine).toBe(true);
  });

  it('retains valid entered values, focuses the summary and links summary errors to controls after invalid Return', () => {
    const formSubmitSpy = vi.spyOn(component['formSubmit'], 'emit');
    fixture.detectChanges();
    const enteredValues = {
      create_casefile_applicant_organisation_name: '   ',
      create_casefile_applicant_organisation_foreign_authority_reference: 'F'.repeat(41),
      create_casefile_applicant_organisation_main_email_address: 'invalid',
      create_casefile_applicant_organisation_address_line_1: '\t',
    } as const;
    const renderedInputs = Object.fromEntries(
      Object.entries(enteredValues).map(([controlName, value]) => [
        controlName,
        setRenderedInputValue(controlName, value),
      ]),
    );
    const validTelephoneValue = '+44 (0)20 CALL-US';
    const validTelephoneInput = setRenderedInputValue(
      'create_casefile_applicant_organisation_other_telephone_number',
      validTelephoneValue,
    );

    (fixture.nativeElement.querySelector('#returnToCaseDetails') as HTMLButtonElement).click();

    expect(component.formErrorSummaryMessage).toEqual([
      { fieldId: 'create_casefile_applicant_organisation_name', message: 'Enter organisation name' },
      {
        fieldId: 'create_casefile_applicant_organisation_foreign_authority_reference',
        message: 'Foreign authority reference must be 40 characters or fewer',
      },
      {
        fieldId: 'create_casefile_applicant_organisation_main_email_address',
        message: 'Enter an email address in the correct format, like name@example.com',
      },
      { fieldId: 'create_casefile_applicant_organisation_address_line_1', message: 'Enter an address' },
      { fieldId: 'create_casefile_applicant_organisation_country_id', message: 'Select a country' },
      { fieldId: 'create_casefile_applicant_organisation_bank_type', message: 'Select an option' },
    ]);
    expect(formSubmitSpy).not.toHaveBeenCalled();
    expect(component.form.controls.create_casefile_applicant_organisation_other_telephone_number.value).toBe(
      validTelephoneValue,
    );
    expect(validTelephoneInput.value).toBe(validTelephoneValue);
    for (const [controlName, value] of Object.entries(enteredValues)) {
      expect(component.form.get(controlName)?.value).toBe(value);
      expect((renderedInputs[controlName] as HTMLInputElement).value).toBe(value);
      const message = component.formErrorSummaryMessage.find((error) => error.fieldId === controlName)?.message;
      expect(fixture.nativeElement.querySelector(`#${controlName}-error-message`)?.textContent).toContain(message);
    }
    expect(
      fixture.nativeElement.querySelector(
        '#create_casefile_applicant_organisation_country_id-autocomplete-error-message',
      )?.textContent,
    ).toContain('Select a country');
    expect(
      fixture.nativeElement.querySelector('#create_casefile_applicant_organisation_bank_type-error-message')
        ?.textContent,
    ).toContain('Select an option');
    const summaryLinks = Array.from(
      fixture.nativeElement.querySelectorAll('.govuk-error-summary__list a') as NodeListOf<HTMLAnchorElement>,
    );
    expect(summaryLinks.map((link) => link.textContent?.trim())).toEqual(
      component.formErrorSummaryMessage.map((error) => error.message),
    );
    expect(document.activeElement).toBe(fixture.nativeElement.querySelector('.govuk-error-summary'));
    summaryLinks[0]?.click();
    expect(document.activeElement).toBe(
      fixture.nativeElement.querySelector('#create_casefile_applicant_organisation_name'),
    );
  });

  it.each([
    ['AB 12', 'AB 12'],
    ['ab-12', 'AB-12'],
    ['AB.12', 'AB.12'],
    [' Ab12 ', ' AB12 '],
    ['AB\u00a012', 'AB\u00a012'],
    ['abß12', 'ABß12'],
  ])('displays invalid reference %j as %j and blocks submission', (reference, expectedReference) => {
    component.initialFormData = CASES_CREATE_CASEFILE_APPLICANT_ORGANISATION_MOCKS.validNoneFormData;
    const formSubmitSpy = vi.spyOn(component['formSubmit'], 'emit');
    fixture.detectChanges();
    const fieldId = 'create_casefile_applicant_organisation_foreign_authority_reference';
    const input = setRenderedInputValue(fieldId, reference);

    (fixture.nativeElement.querySelector('#returnToCaseDetails') as HTMLButtonElement).click();

    const message = 'Foreign authority reference must contain letters and numbers only';
    expect(component.formErrorSummaryMessage).toEqual([{ fieldId, message }]);
    expect(fixture.nativeElement.querySelector(`#${fieldId}-error-message`)?.textContent).toContain(message);
    expect(input.value).toBe(expectedReference);
    expect(formSubmitSpy).not.toHaveBeenCalled();
  });

  it('uses shared capitalisation and keeps the caret position for a valid foreign authority reference', () => {
    component.initialFormData = CASES_CREATE_CASEFILE_APPLICANT_ORGANISATION_MOCKS.validNoneFormData;
    fixture.detectChanges();
    const reference = component.form.controls.create_casefile_applicant_organisation_foreign_authority_reference;
    const capitalisation = fixture.debugElement
      .queryAll(By.directive(CapitalisationDirective))
      .map((element) => element.injector.get(CapitalisationDirective));
    expect(capitalisation.some((directive) => directive.control === reference)).toBe(true);

    const input = fixture.nativeElement.querySelector(
      '#create_casefile_applicant_organisation_foreign_authority_reference',
    ) as HTMLInputElement;
    input.focus();
    input.value = 'Ab123';
    input.setSelectionRange(2, 2);
    input.dispatchEvent(new Event('input', { bubbles: true }));

    expect(input.value).toBe('AB123');
    expect(input.selectionStart).toBe(2);
    expect(input.selectionEnd).toBe(2);
  });

  it('uppercases the rendered organisation name, authority reference, postal code and UK payment reference on submit', () => {
    component.initialFormData = CASES_CREATE_CASEFILE_APPLICANT_ORGANISATION_MOCKS.validUkFormData;
    const formSubmitSpy = vi.spyOn(component['formSubmit'], 'emit');
    fixture.detectChanges();
    const uppercaseValues = {
      create_casefile_applicant_organisation_name: ['Example Organisation', 'EXAMPLE ORGANISATION'],
      create_casefile_applicant_organisation_foreign_authority_reference: ['faAb12', 'FAAB12'],
      create_casefile_applicant_organisation_postal_or_zip_code: ['ab1 2cd', 'AB1 2CD'],
      create_casefile_applicant_organisation_uk_bank_payment_reference: ['pay-Ab12', 'PAY-AB12'],
    } as const;
    const unchangedValues = {
      create_casefile_applicant_organisation_main_email_address: 'Mixed.Case@example.com',
      create_casefile_applicant_organisation_address_line_1: '1 Mixed Street',
      create_casefile_applicant_organisation_uk_bank_name_on_account: 'Example Account',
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
        ...CASES_CREATE_CASEFILE_APPLICANT_ORGANISATION_MOCKS.validUkFormData,
        ...unchangedValues,
        create_casefile_applicant_organisation_name: 'EXAMPLE ORGANISATION',
        create_casefile_applicant_organisation_foreign_authority_reference: 'FAAB12',
        create_casefile_applicant_organisation_postal_or_zip_code: 'AB1 2CD',
        create_casefile_applicant_organisation_uk_bank_payment_reference: 'PAY-AB12',
      },
      nestedFlow: false,
    });
  });

  it('uppercases the rendered non-UK payment reference without changing account or bank names', () => {
    component.initialFormData = {
      ...CASES_CREATE_CASEFILE_APPLICANT_ORGANISATION_MOCKS.validNonUkFormData,
      create_casefile_applicant_organisation_non_uk_bank_branch_sort_code: null,
    };
    const formSubmitSpy = vi.spyOn(component['formSubmit'], 'emit');
    fixture.detectChanges();

    expect(
      setRenderedInputValue('create_casefile_applicant_organisation_non_uk_bank_payment_reference', 'ref-Ab12').value,
    ).toBe('REF-AB12');
    expect(
      setRenderedInputValue('create_casefile_applicant_organisation_non_uk_bank_name_on_account', 'Mixed Account')
        .value,
    ).toBe('Mixed Account');
    expect(setRenderedInputValue('create_casefile_applicant_organisation_non_uk_bank_name', 'Mixed Bank').value).toBe(
      'Mixed Bank',
    );
    (fixture.nativeElement.querySelector('#returnToCaseDetails') as HTMLButtonElement).click();

    expect(formSubmitSpy).toHaveBeenCalledWith({
      formData: {
        ...component.initialFormData,
        create_casefile_applicant_organisation_non_uk_bank_payment_reference: 'REF-AB12',
        create_casefile_applicant_organisation_non_uk_bank_name_on_account: 'Mixed Account',
        create_casefile_applicant_organisation_non_uk_bank_name: 'Mixed Bank',
      },
      nestedFlow: false,
    });
  });

  it('emits dirty-state changes, complete valid form data and Cancel exactly once', () => {
    component.initialFormData = CASES_CREATE_CASEFILE_APPLICANT_ORGANISATION_MOCKS.validUkFormData;
    const unsavedChangesSpy = vi.spyOn(component['unsavedChanges'], 'emit');
    const formSubmitSpy = vi.spyOn(component['formSubmit'], 'emit');
    const cancelSpy = vi.spyOn(component.cancel, 'emit');
    fixture.detectChanges();
    const organisationName = setRenderedInputValue(
      'create_casefile_applicant_organisation_name',
      'Updated Organisation',
    );

    expect(organisationName.value).toBe('UPDATED ORGANISATION');
    expect(component.form.dirty).toBe(true);
    expect(unsavedChangesSpy).toHaveBeenCalledTimes(1);
    expect(unsavedChangesSpy).toHaveBeenCalledWith(true);
    (fixture.nativeElement.querySelector('#returnToCaseDetails') as HTMLButtonElement).click();
    expect(formSubmitSpy).toHaveBeenCalledOnce();
    expect(formSubmitSpy).toHaveBeenCalledWith({
      formData: {
        ...CASES_CREATE_CASEFILE_APPLICANT_ORGANISATION_MOCKS.validUkFormData,
        create_casefile_applicant_organisation_name: 'UPDATED ORGANISATION',
      },
      nestedFlow: false,
    });
    expect(unsavedChangesSpy).toHaveBeenCalledTimes(2);
    expect(unsavedChangesSpy).toHaveBeenLastCalledWith(false);

    const cancelHost = fixture.nativeElement.querySelector(
      'opal-lib-govuk-cancel-link#cancelApplicantDetails',
    ) as HTMLElement;
    expect(cancelHost.id).toBe('cancelApplicantDetails');
    (cancelHost.querySelector('a') as HTMLAnchorElement).click();
    expect(cancelSpy).toHaveBeenCalledOnce();
  });

  it('cleans up the IBAN-to-BIC revalidation subscription on destroy', () => {
    component.initialFormData = {
      ...CASES_CREATE_CASEFILE_APPLICANT_ORGANISATION_MOCKS.validNonUkFormData,
      create_casefile_applicant_organisation_non_uk_bank_bic_swift_code: null,
      create_casefile_applicant_organisation_non_uk_bank_iban: null,
      create_casefile_applicant_organisation_non_uk_bank_branch_sort_code: null,
    };
    fixture.detectChanges();
    const bic = component.form.controls.create_casefile_applicant_organisation_non_uk_bank_bic_swift_code;
    const iban = component.form.controls.create_casefile_applicant_organisation_non_uk_bank_iban;
    const updateSpy = vi.spyOn(bic, 'updateValueAndValidity');

    iban.setValue('GB29NWBK60161331926819');
    expect(updateSpy).toHaveBeenCalled();
    updateSpy.mockClear();
    fixture.destroy();
    iban.setValue('GB82WEST12345698765432');

    expect(updateSpy).not.toHaveBeenCalled();
  });
  it('keeps a restored text edit dirty in Create Case File', () => {
    const field = component.fieldNames.organisationName;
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
    const prefix = 'create_casefile_applicant_organisation_';
    function account(bankingVisible = true): void {
      fixture.componentRef.setInput('context', {
        kind: 'account',
        caption: 'Synthetic account',
        age: 0,
        bankingVisible,
        unavailableCountries: { main: { id: 999, name: null } },
      });
    }
    it('defers closing the country list until the action is activated in account mode only', () => {
      fixture.detectChanges();
      const host: HTMLElement = fixture.nativeElement;
      const actions = host.querySelector<HTMLElement>('.govuk-button-group')!;
      const cancel = actions.querySelector('a')!;
      const field = document.createElement('input');
      host.querySelector('opal-lib-alphagov-accessible-autocomplete')!.append(field);
      const press = (target: HTMLElement) =>
        target.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));

      field.focus();
      expect(press(cancel)).toBe(true);
      account();
      fixture.detectChanges();
      expect(press(actions)).toBe(true);
      expect(press(cancel)).toBe(false);
      expect(document.activeElement).toBe(field);

      const onCancel = vi.fn(() => document.activeElement);
      component.cancel.subscribe(onCancel);
      cancel.click();
      expect(onCancel).toHaveReturnedWith(cancel);
      expect(press(cancel)).toBe(true);
    });

    it('leaves a chooser in another form alone', () => {
      account();
      fixture.detectChanges();
      const host: HTMLElement = fixture.nativeElement;
      const other = document.createElement('form');
      const chooser = document.createElement('opal-lib-alphagov-accessible-autocomplete');
      const field = document.createElement('input');
      chooser.append(field);
      other.append(chooser);
      host.append(other);
      field.focus();
      const press = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
      expect(host.querySelector('#returnToCaseDetails')!.dispatchEvent(press)).toBe(true);
    });

    const validUk = CASES_CREATE_CASEFILE_APPLICANT_ORGANISATION_MOCKS.validUkFormData;

    it('compares the uppercased name and independent whitespace even on an invalid form', () => {
      account();
      const { organisationName, otherEmailAddress } = component.fieldNames;
      component.initialFormData = { ...validUk, [organisationName]: 'SYNTHETIC ORG', [otherEmailAddress]: null };
      fixture.detectChanges();
      const unsaved = vi.spyOn(component['unsavedChanges'], 'emit');
      setRenderedInputValue(organisationName, '');
      expect(component.form.controls[organisationName].invalid).toBe(true);
      expect(unsaved).toHaveBeenLastCalledWith(true);
      setRenderedInputValue(otherEmailAddress, ' ');
      expect(setRenderedInputValue(organisationName, 'synthetic org').value).toBe('SYNTHETIC ORG');
      expect(unsaved).toHaveBeenLastCalledWith(true);
      setRenderedInputValue(otherEmailAddress, '');
      expect(unsaved).toHaveBeenLastCalledWith(false);
      expect(component.form.dirty).toBe(true);
    });

    it('retains a confirmed country across one pending submission until the original is confirmed', () => {
      account();
      component.initialFormData = validUk;
      fixture.detectChanges();
      const unsaved = vi.spyOn(component['unsavedChanges'], 'emit');
      const submit = vi.spyOn(component['formSubmit'], 'emit');
      const chooser = fixture.debugElement.query(
        By.directive(AlphagovAccessibleAutocompleteComponent),
      ).componentInstance;
      chooser.handleOnConfirm('France');
      expect(unsaved).toHaveBeenLastCalledWith(true);
      component.handleFormSubmit(new SubmitEvent('submit'));
      expect(submit).toHaveBeenCalledOnce();
      expect(unsaved).toHaveBeenLastCalledWith(true);
      fixture.componentRef.setInput('pending', true);
      fixture.detectChanges();
      component.handleFormSubmit(new SubmitEvent('submit'));
      expect(submit).toHaveBeenCalledOnce();
      fixture.componentRef.setInput('pending', false);
      fixture.detectChanges();
      expect(component.form.controls[component.fieldNames.countryId].value).toBe(250);
      expect(unsaved).toHaveBeenLastCalledWith(true);
      chooser.handleOnConfirm('United Kingdom');
      expect(unsaved).toHaveBeenLastCalledWith(false);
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
      country.setValue(826);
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
      component.form.controls.create_casefile_applicant_organisation_bank_type.setValue('non-uk');
      const number = component.form.controls.create_casefile_applicant_organisation_non_uk_bank_account_number;
      number.setValue('ABC123');
      expect(number.hasError('nonUkAccountNumberPattern')).toBe(account);
      number.setValue('00123456789012345678');
      expect(number.valid).toBe(true);
      number.setValue('001234567890123456789');
      expect(number.hasError('maxlength')).toBe(true);
    },
  );
});
