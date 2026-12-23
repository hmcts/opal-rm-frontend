import type { FormArray } from '@angular/forms';
import { MojDatePickerComponent } from '@hmcts/opal-frontend-common/components/moj/moj-date-picker';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { AlphagovAccessibleAutocompleteComponent } from '@hmcts/opal-frontend-common/components/alphagov/alphagov-accessible-autocomplete';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CasesDateOfBirthAgeComponent } from '../cases-date-of-birth-age/cases-date-of-birth-age.component';
import { CasesRestrictedInformationComponent } from '../cases-restricted-information/cases-restricted-information.component';
import { CasesThirdPartyComponent } from '../cases-third-party/cases-third-party.component';
import { CASES_CREATE_CASEFILE_RESPONDENT_DETAILS_MOCKS } from '../../cases-create-casefile/cases-create-casefile-respondent-details/mocks/cases-create-casefile-respondent-details.mock';
import type { ICasesRespondentDetailsFormData } from './interfaces/cases-respondent-details-form-data.interface';
import { CasesRespondentDetailsFormComponent } from './cases-respondent-details-form.component';

describe('CasesCreateCasefileRespondentDetailsFormComponent', () => {
  let fixture: ComponentFixture<CasesRespondentDetailsFormComponent>;
  let component: CasesRespondentDetailsFormComponent;

  const emptyFormData: ICasesRespondentDetailsFormData = {
    create_casefile_respondent_details_title: null,
    create_casefile_respondent_details_first_names: null,
    create_casefile_respondent_details_last_name: null,
    create_casefile_respondent_details_add_aliases: false,
    create_casefile_respondent_details_aliases: [],
    create_casefile_respondent_details_date_of_birth: null,
    create_casefile_respondent_details_national_insurance_number: null,
    create_casefile_respondent_details_other_personal_information: null,
    create_casefile_respondent_details_main_email_address: null,
    create_casefile_respondent_details_other_email_address: null,
    create_casefile_respondent_details_main_telephone_number: null,
    create_casefile_respondent_details_other_telephone_number: null,
    create_casefile_respondent_details_address_line_1: null,
    create_casefile_respondent_details_address_line_2: null,
    create_casefile_respondent_details_address_line_3: null,
    create_casefile_respondent_details_address_line_4: null,
    create_casefile_respondent_details_address_line_5: null,
    create_casefile_respondent_details_postal_or_zip_code: null,
    create_casefile_respondent_details_country_id: null,
    create_casefile_respondent_details_send_correspondence_to_third_party: false,
    create_casefile_respondent_details_third_party_name_or_organisation: null,
    create_casefile_respondent_details_third_party_relationship: null,
    create_casefile_respondent_details_third_party_reference: null,
    create_casefile_respondent_details_third_party_address_line_1: null,
    create_casefile_respondent_details_third_party_address_line_2: null,
    create_casefile_respondent_details_third_party_address_line_3: null,
    create_casefile_respondent_details_third_party_address_line_4: null,
    create_casefile_respondent_details_third_party_address_line_5: null,
    create_casefile_respondent_details_third_party_postal_or_zip_code: null,
    create_casefile_respondent_details_third_party_country_id: null,
    create_casefile_respondent_details_add_employer_details: false,
    create_casefile_respondent_details_employer_name: null,
    create_casefile_respondent_details_employee_reference: null,
    create_casefile_respondent_details_employer_email_address: null,
    create_casefile_respondent_details_employer_telephone_number: null,
    create_casefile_respondent_details_employer_address_line_1: null,
    create_casefile_respondent_details_employer_address_line_2: null,
    create_casefile_respondent_details_employer_address_line_3: null,
    create_casefile_respondent_details_employer_address_line_4: null,
    create_casefile_respondent_details_employer_address_line_5: null,
    create_casefile_respondent_details_employer_postal_or_zip_code: null,
    create_casefile_respondent_details_employer_country_id: null,
    create_casefile_respondent_details_restricted_information: false,
    create_casefile_respondent_details_restricted_information_reason: null,
  };

  const createComponent = (): void => {
    fixture = TestBed.createComponent(CasesRespondentDetailsFormComponent);
    component = fixture.componentInstance;
    component.initialFormData = emptyFormData;
    component.countryAutocompleteItems = [{ name: 'England', value: 1 }];
    component.countrySelectOptions = [{ name: 'England', value: 1 }];
  };

  beforeEach(async () => {
    document.body.classList.add('govuk-frontend-supported', 'js-enabled');
    vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
    await TestBed.configureTestingModule({
      imports: [CasesRespondentDetailsFormComponent],
      providers: [provideRouter([])],
    }).compileComponents();

    createComponent();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it.each(['creation', 'account'] as const)('keeps the agreed presentation isolated to %s mode', (mode) => {
    const account = mode === 'account';
    if (account) fixture.componentRef.setInput('context', { kind: 'account', caption: 'SYNTHETIC ACCOUNT', age: 43 });
    component.initialFormData = {
      ...emptyFormData,
      create_casefile_respondent_details_send_correspondence_to_third_party: true,
      create_casefile_respondent_details_add_employer_details: true,
      create_casefile_respondent_details_restricted_information: true,
    };
    fixture.detectChanges();

    const page = fixture.nativeElement as HTMLElement;
    expect(page.querySelector('form')?.hasAttribute('inert')).toBe(false);
    const field = (name: string) => 'create_casefile_respondent_details_' + name;
    expect(page.querySelector('#' + field('other_personal_information') + '-hint')?.textContent?.trim()).toBe(
      account
        ? 'For example, a passport number, social security number, or military service number'
        : 'For example, passport number or military personnel details',
    );
    expect(page.querySelector('label[for="' + field('third_party_reference') + '"]')?.textContent?.trim()).toBe(
      account ? 'Reference (if applicable)' : 'Reference',
    );
    expect(page.textContent?.includes('You can add a different address for correspondence')).toBe(account);
    expect(page.querySelector('h3')?.textContent?.trim()).toBe(account ? 'Employer address' : undefined);
    expect(page.querySelector('#' + field('third_party_country_id'))?.classList.contains('govuk-!-width-full')).toBe(
      account,
    );
    for (const name of ['employer_name', 'employee_reference', 'employer_email_address', 'employer_telephone_number']) {
      expect(page.querySelector('label[for="' + field(name) + '"]')?.classList.contains('govuk-label--s')).toBe(
        account,
      );
    }
    expect(page.querySelector('#' + field('restrictions') + ' h2')?.textContent?.trim()).toBe(
      account ? 'Restrict personal information' : 'Restricted information',
    );
    expect(
      page.textContent?.includes(
        'A flag will be added to the account to remind HMCTS staff not to share the respondent’s details with third parties',
      ),
    ).toBe(account);
  });

  it.each([
    { entered: '  SW1A 1AA  ', expected: 'SW1A 1AA', valid: true },
    { entered: '  k1a  0b1  ', expected: 'K1A  0B1', valid: true },
    { entered: '  ab  12-345  ', expected: 'AB  12-345', valid: true },
    { entered: '  12345678901  ', expected: '12345678901', valid: false },
    { entered: '           ', expected: '', valid: true },
    { entered: '', expected: '', valid: true },
    { entered: null, expected: null, valid: true },
  ])('trims employer postal value $entered on blur and revalidates it', (example) => {
    component.initialFormData = {
      ...CASES_CREATE_CASEFILE_RESPONDENT_DETAILS_MOCKS.validFormData,
      create_casefile_respondent_details_add_employer_details: true,
      create_casefile_respondent_details_employer_name: 'Example employer',
      create_casefile_respondent_details_employer_address_line_1: '3 Test Street',
      create_casefile_respondent_details_employer_country_id: 1,
      create_casefile_respondent_details_employer_postal_or_zip_code: null,
    };
    fixture.detectChanges();
    const fieldName = 'create_casefile_respondent_details_employer_postal_or_zip_code';
    const input = fixture.nativeElement.querySelector(`#${fieldName}`) as HTMLInputElement;
    if (example.entered !== null) {
      input.value = example.entered;
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }

    input.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));

    expect(input.value).toBe(example.expected ?? '');
    expect(component.form.get(fieldName)?.value).toBe(example.expected);
    expect(component.form.get(fieldName)?.valid).toBe(example.valid);
  });

  it.each([
    ['create_casefile_respondent_details_last_name', 'McRespondent', 'MCRESPONDENT'],
    ['create_casefile_respondent_details_national_insurance_number', 'ab123456c', 'AB123456C'],
    ['create_casefile_respondent_details_postal_or_zip_code', 'sw1a 1aa', 'SW1A 1AA'],
  ])('uppercases typed %s in the control and submitted form', (fieldName, enteredValue, expectedValue) => {
    component.initialFormData = CASES_CREATE_CASEFILE_RESPONDENT_DETAILS_MOCKS.validFormData;
    const formSubmitSpy = vi.spyOn(component['formSubmit'], 'emit');
    fixture.detectChanges();

    const input = fixture.nativeElement.querySelector(`#${fieldName}`) as HTMLInputElement;
    input.value = enteredValue;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    (fixture.nativeElement.querySelector('#returnToCaseDetails') as HTMLButtonElement).click();

    expect(input.value).toBe(expectedValue);
    expect(component.form.controls[fieldName].value).toBe(expectedValue);
    expect(formSubmitSpy).toHaveBeenCalledOnce();
    expect(formSubmitSpy).toHaveBeenCalledWith({
      formData: {
        ...CASES_CREATE_CASEFILE_RESPONDENT_DETAILS_MOCKS.validFormData,
        [fieldName]: expectedValue,
      },
      nestedFlow: false,
    });
  });

  it('uppercases every newly added alias surname while preserving typed first names', async () => {
    component.initialFormData = {
      ...CASES_CREATE_CASEFILE_RESPONDENT_DETAILS_MOCKS.validFormData,
      create_casefile_respondent_details_add_aliases: false,
      create_casefile_respondent_details_aliases: [],
    };
    const formSubmitSpy = vi.spyOn(component['formSubmit'], 'emit');
    fixture.detectChanges();

    (
      fixture.nativeElement.querySelector('#create_casefile_respondent_details_add_aliases') as HTMLInputElement
    ).click();
    fixture.detectChanges();
    for (let index = 1; index < 5; index += 1) {
      (fixture.nativeElement.querySelector('#addRespondentAlias') as HTMLButtonElement).click();
      fixture.detectChanges();
    }
    await fixture.whenStable();

    const expectedAliases = [];
    for (let index = 0; index < 5; index += 1) {
      const firstNames = `MiXeD Alias ${index + 1}`;
      const lastName = `McAlias ${index + 1}`;
      const firstNamesInput = fixture.nativeElement.querySelector(
        `#create_casefile_respondent_details_alias_first_names_${index}`,
      ) as HTMLInputElement;
      const lastNameInput = fixture.nativeElement.querySelector(
        `#create_casefile_respondent_details_alias_last_name_${index}`,
      ) as HTMLInputElement;
      firstNamesInput.value = firstNames;
      firstNamesInput.dispatchEvent(new Event('input', { bubbles: true }));
      lastNameInput.value = lastName;
      lastNameInput.dispatchEvent(new Event('input', { bubbles: true }));
      expectedAliases.push({ firstNames, lastName: `MCALIAS ${index + 1}` });
    }
    (fixture.nativeElement.querySelector('#returnToCaseDetails') as HTMLButtonElement).click();

    expect(formSubmitSpy).toHaveBeenCalledOnce();
    expect(formSubmitSpy.mock.calls[0]?.[0]?.formData.create_casefile_respondent_details_aliases).toEqual(
      expectedAliases,
    );
    for (let index = 0; index < 5; index += 1) {
      expect(
        (
          fixture.nativeElement.querySelector(
            `#create_casefile_respondent_details_alias_last_name_${index}`,
          ) as HTMLInputElement
        ).value,
      ).toBe(expectedAliases[index].lastName);
      expect(
        (
          fixture.nativeElement.querySelector(
            `#create_casefile_respondent_details_alias_first_names_${index}`,
          ) as HTMLInputElement
        ).value,
      ).toBe(expectedAliases[index].firstNames);
    }
  });

  it('uppercases typed employee references and employer postal codes without changing other employer fields', () => {
    component.initialFormData = {
      ...CASES_CREATE_CASEFILE_RESPONDENT_DETAILS_MOCKS.validFormData,
      create_casefile_respondent_details_add_employer_details: true,
      create_casefile_respondent_details_employer_name: 'Mixed Employer',
      create_casefile_respondent_details_employer_address_line_1: '3 Mixed Street',
      create_casefile_respondent_details_employer_country_id: 1,
    };
    const formSubmitSpy = vi.spyOn(component['formSubmit'], 'emit');
    fixture.detectChanges();

    const enteredValues = {
      create_casefile_respondent_details_employee_reference: 'emp/ab-123',
      create_casefile_respondent_details_employer_postal_or_zip_code: 'k1a 0b1',
      create_casefile_respondent_details_employer_name: 'MiXeD Employer',
      create_casefile_respondent_details_employer_email_address: 'MiXeD@example.com',
      create_casefile_respondent_details_employer_address_line_1: '3 MiXeD Street',
    };
    for (const [fieldName, value] of Object.entries(enteredValues)) {
      const input = fixture.nativeElement.querySelector(`#${fieldName}`) as HTMLInputElement;
      input.value = value;
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }
    (fixture.nativeElement.querySelector('#returnToCaseDetails') as HTMLButtonElement).click();

    expect(formSubmitSpy).toHaveBeenCalledOnce();
    expect(formSubmitSpy).toHaveBeenCalledWith({
      formData: {
        ...component.initialFormData,
        ...enteredValues,
        create_casefile_respondent_details_employee_reference: 'EMP/AB-123',
        create_casefile_respondent_details_employer_postal_or_zip_code: 'K1A 0B1',
      },
      nestedFlow: false,
    });
    expect(component.form.controls['create_casefile_respondent_details_employee_reference'].value).toBe('EMP/AB-123');
    expect(component.form.controls['create_casefile_respondent_details_employer_postal_or_zip_code'].value).toBe(
      'K1A 0B1',
    );
  });

  it('uses canonical, unique identifiers for every form control and error-summary target', () => {
    fixture.detectChanges();
    component.form.controls['create_casefile_respondent_details_add_aliases'].setValue(true);
    component.form.controls['create_casefile_respondent_details_send_correspondence_to_third_party'].setValue(true);
    component.form.controls['create_casefile_respondent_details_add_employer_details'].setValue(true);
    component.form.controls['create_casefile_respondent_details_restricted_information'].setValue(true);
    fixture.detectChanges();
    component.handleFormSubmit(new SubmitEvent('submit'));
    fixture.detectChanges();

    const controls = Array.from(
      fixture.nativeElement.querySelectorAll('input, select, textarea') as NodeListOf<HTMLElement>,
    );
    const ids = controls.map((control) => control.id);
    const names = controls.map((control) => control.getAttribute('name') ?? '');

    expect(ids.every((id) => id.startsWith('create_casefile_respondent_details_'))).toBe(true);
    expect(names.every((name) => name.startsWith('create_casefile_respondent_details_'))).toBe(true);
    expect(new Set(ids).size).toBe(ids.length);
    for (const controlName of Object.keys(component.form.controls).filter((name) => !name.endsWith('_aliases'))) {
      expect(names).toContain(controlName);
    }
    for (const error of component.formErrorSummaryMessage) {
      expect(fixture.nativeElement.querySelectorAll(`[id="${error.fieldId}"]`)).toHaveLength(1);
    }
  });

  it('builds the required base controls and leaves optional branches disabled', () => {
    fixture.detectChanges();

    expect(component.form.controls['create_casefile_respondent_details_first_names'].hasError('required')).toBe(true);
    expect(component.form.controls['create_casefile_respondent_details_address_line_1'].hasError('required')).toBe(
      true,
    );
    expect(component.form.controls['create_casefile_respondent_details_country_id'].hasError('required')).toBe(true);
    expect(component.form.controls['create_casefile_respondent_details_employer_name'].disabled).toBe(true);
    expect(
      component.form.controls['create_casefile_respondent_details_third_party_name_or_organisation'].disabled,
    ).toBe(true);
    expect(component.form.controls['create_casefile_respondent_details_restricted_information_reason'].disabled).toBe(
      true,
    );
  });

  it('passes the original form and respondent-specific contracts to the shared conditional sections', () => {
    fixture.detectChanges();

    const thirdParty = fixture.debugElement.query(By.directive(CasesThirdPartyComponent))
      .componentInstance as CasesThirdPartyComponent;
    expect(thirdParty.form).toBe(component.form);
    expect(thirdParty.formControlErrorMessages).toBe(component.formControlErrorMessages);
    expect(thirdParty.fieldNames).toEqual({
      nameOrOrganisation: 'create_casefile_respondent_details_third_party_name_or_organisation',
      relationship: 'create_casefile_respondent_details_third_party_relationship',
      reference: 'create_casefile_respondent_details_third_party_reference',
      addressLine1: 'create_casefile_respondent_details_third_party_address_line_1',
      addressLine2: 'create_casefile_respondent_details_third_party_address_line_2',
      addressLine3: 'create_casefile_respondent_details_third_party_address_line_3',
      addressLine4: 'create_casefile_respondent_details_third_party_address_line_4',
      addressLine5: 'create_casefile_respondent_details_third_party_address_line_5',
      postalOrZipCode: 'create_casefile_respondent_details_third_party_postal_or_zip_code',
      countryId: 'create_casefile_respondent_details_third_party_country_id',
    });
    expect(thirdParty.checkboxFieldName).toBe('create_casefile_respondent_details_send_correspondence_to_third_party');
    expect(thirdParty.checkboxFieldsetId).toBe(
      'create_casefile_respondent_details_send_correspondence_to_third_party_fieldset',
    );
    expect(thirdParty.conditionalId).toBe('respondentThirdPartyConditional');
    expect(thirdParty.relationshipLabel).toBe('Relationship to the respondent');
    expect(thirdParty.countrySelectOptions).toBe(component.countrySelectOptions);

    const restrictedInformation = fixture.debugElement.query(By.directive(CasesRestrictedInformationComponent))
      .componentInstance as CasesRestrictedInformationComponent;
    expect(restrictedInformation.form).toBe(component.form);
    expect(restrictedInformation.formControlErrorMessages).toBe(component.formControlErrorMessages);
    expect(restrictedInformation.checkboxFieldName).toBe('create_casefile_respondent_details_restricted_information');
    expect(restrictedInformation.reasonFieldName).toBe(
      'create_casefile_respondent_details_restricted_information_reason',
    );
    expect(restrictedInformation.checkboxFieldsetId).toBe(
      'create_casefile_respondent_details_restricted_information_fieldset',
    );
    expect(restrictedInformation.conditionalId).toBe('respondentRestrictedInformationConditional');
    expect(restrictedInformation.checkboxLabel).toBe('Restrict the respondent’s personal information');
  });

  it('adds aliases up to five and clears them immediately when deselected', () => {
    fixture.detectChanges();

    component.form.controls['create_casefile_respondent_details_add_aliases'].setValue(true);
    for (let index = 1; index < 5; index += 1) {
      component.addAlias(index, 'create_casefile_respondent_details_aliases');
    }
    component.addAlias(5, 'create_casefile_respondent_details_aliases');
    expect(component.aliasControls).toHaveLength(5);

    component.form.controls['create_casefile_respondent_details_add_aliases'].setValue(false);
    expect(component.aliasControls).toHaveLength(0);
    expect(component.form.controls['create_casefile_respondent_details_aliases'].value).toEqual([]);
  });

  it.each([
    ['create_casefile_respondent_details_add_employer_details', 'create_casefile_respondent_details_employer_name'],
    [
      'create_casefile_respondent_details_send_correspondence_to_third_party',
      'create_casefile_respondent_details_third_party_name_or_organisation',
    ],
    [
      'create_casefile_respondent_details_restricted_information',
      'create_casefile_respondent_details_restricted_information_reason',
    ],
  ])('enables, requires and then clears %s branch controls', (checkboxName, fieldName) => {
    fixture.detectChanges();

    component.form.controls[checkboxName].setValue(true);
    component.form.controls[fieldName].setValue('Temporary value');
    expect(component.form.controls[fieldName].enabled).toBe(true);

    component.form.controls[checkboxName].setValue(false);
    expect(component.form.controls[fieldName].disabled).toBe(true);
    expect(component.form.controls[fieldName].value).toBeNull();
  });

  it.each([
    [
      'create_casefile_respondent_details_send_correspondence_to_third_party',
      [
        'create_casefile_respondent_details_third_party_name_or_organisation',
        'create_casefile_respondent_details_third_party_relationship',
        'create_casefile_respondent_details_third_party_address_line_1',
        'create_casefile_respondent_details_third_party_country_id',
      ],
    ],
    [
      'create_casefile_respondent_details_add_employer_details',
      [
        'create_casefile_respondent_details_employer_name',
        'create_casefile_respondent_details_employer_address_line_1',
        'create_casefile_respondent_details_employer_country_id',
      ],
    ],
    [
      'create_casefile_respondent_details_restricted_information',
      ['create_casefile_respondent_details_restricted_information_reason'],
    ],
  ])('requires every configured control when %s is selected', (checkboxName, requiredControlNames) => {
    fixture.detectChanges();

    component.form.controls[checkboxName].setValue(true);

    for (const controlName of requiredControlNames) {
      expect(component.form.controls[controlName].enabled).toBe(true);
      expect(component.form.controls[controlName].hasError('required')).toBe(true);
    }
  });

  it('adds required validators without dropping branch length validators', () => {
    fixture.detectChanges();

    const nameControl = component.form.controls['create_casefile_respondent_details_third_party_name_or_organisation'];
    component.form.controls['create_casefile_respondent_details_send_correspondence_to_third_party'].setValue(true);

    expect(nameControl.hasError('required')).toBe(true);
    nameControl.setValue('a'.repeat(41));
    expect(nameControl.hasError('maxlength')).toBe(true);
  });

  it('clears conditional control and summary errors when a branch is deselected', () => {
    fixture.detectChanges();

    component.form.controls['create_casefile_respondent_details_send_correspondence_to_third_party'].setValue(true);
    component.handleFormSubmit(new SubmitEvent('submit'));
    expect(component.formControlErrorMessages['create_casefile_respondent_details_third_party_country_id']).toBe(
      'Select a country',
    );

    component.form.controls['create_casefile_respondent_details_send_correspondence_to_third_party'].setValue(false);

    expect(component.formControlErrorMessages['create_casefile_respondent_details_third_party_country_id']).toBeNull();
    expect(component.formErrorSummaryMessage).not.toContainEqual({
      fieldId: 'create_casefile_respondent_details_third_party_country_id',
      message: 'Select a country',
    });
  });

  it('does not accept a future date or invalid email and does not phone-pattern validate', () => {
    fixture.detectChanges();

    component.form.controls['create_casefile_respondent_details_date_of_birth'].setValue('01/01/2999');
    component.form.controls['create_casefile_respondent_details_main_email_address'].setValue('invalid');
    component.form.controls['create_casefile_respondent_details_main_telephone_number'].setValue(
      'international + value',
    );

    expect(
      component.form.controls['create_casefile_respondent_details_date_of_birth'].hasError('invalidDateOfBirth'),
    ).toBe(true);
    expect(
      component.form.controls['create_casefile_respondent_details_main_email_address'].hasError('emailPattern'),
    ).toBe(true);
    expect(component.form.controls['create_casefile_respondent_details_main_telephone_number'].valid).toBe(true);
  });

  it.each(['AB123456C', 'AB123456', '12Y12345'])(
    'accepts approved National Insurance number format %s',
    (nationalInsuranceNumber) => {
      fixture.detectChanges();

      const control = component.form.controls['create_casefile_respondent_details_national_insurance_number'];
      control.setValue(nationalInsuranceNumber);

      expect(control.errors).toBeNull();
    },
  );

  it.each(['A123456', 'ABC123456', 'AB12345', 'AB123456CD', '1Y12345', '12X12345', '12Y1234', '12Y123456'])(
    'rejects invalid National Insurance number boundary %s',
    (nationalInsuranceNumber) => {
      fixture.detectChanges();

      const control = component.form.controls['create_casefile_respondent_details_national_insurance_number'];
      control.setValue(nationalInsuranceNumber);

      expect(control.hasError('nationalInsuranceNumberPattern')).toBe(true);
    },
  );

  it.each([null, ''])('allows an optional National Insurance number value of %s', (nationalInsuranceNumber) => {
    fixture.detectChanges();

    const control = component.form.controls['create_casefile_respondent_details_national_insurance_number'];
    control.setValue(nationalInsuranceNumber);

    expect(control.errors).toBeNull();
  });

  it('renders the approved National Insurance number error under the preserved error key', () => {
    component.initialFormData = {
      ...CASES_CREATE_CASEFILE_RESPONDENT_DETAILS_MOCKS.validFormData,
      create_casefile_respondent_details_national_insurance_number: 'invalid',
    };
    const formSubmitSpy = vi.spyOn(component['formSubmit'], 'emit');
    fixture.detectChanges();

    component.handleFormSubmit(new SubmitEvent('submit', { cancelable: true }));
    fixture.detectChanges();

    const message = 'Enter a National Insurance number in the format AANNNNNNA';
    expect(formSubmitSpy).not.toHaveBeenCalled();
    expect(
      component.form.controls['create_casefile_respondent_details_national_insurance_number'].hasError(
        'nationalInsuranceNumberPattern',
      ),
    ).toBe(true);
    expect(component.formControlErrorMessages['create_casefile_respondent_details_national_insurance_number']).toBe(
      message,
    );
    expect(component.formErrorSummaryMessage).toContainEqual({
      fieldId: 'create_casefile_respondent_details_national_insurance_number',
      message,
    });
    expect(
      fixture.nativeElement.querySelector('#create_casefile_respondent_details_national_insurance_number-error-message')
        ?.textContent,
    ).toContain(message);
  });

  it('blocks whitespace-only required text and renders each existing exact error message', () => {
    component.initialFormData = {
      ...CASES_CREATE_CASEFILE_RESPONDENT_DETAILS_MOCKS.validFormData,
      create_casefile_respondent_details_first_names: '   ',
      create_casefile_respondent_details_last_name: '\t',
      create_casefile_respondent_details_aliases: [{ firstNames: '  ', lastName: '\n' }],
      create_casefile_respondent_details_address_line_1: '   ',
      create_casefile_respondent_details_send_correspondence_to_third_party: true,
      create_casefile_respondent_details_third_party_name_or_organisation: '\t',
      create_casefile_respondent_details_third_party_relationship: '   ',
      create_casefile_respondent_details_third_party_address_line_1: '\n',
      create_casefile_respondent_details_third_party_country_id: 1,
      create_casefile_respondent_details_add_employer_details: true,
      create_casefile_respondent_details_employer_name: '   ',
      create_casefile_respondent_details_employer_address_line_1: '\t',
      create_casefile_respondent_details_employer_country_id: 1,
      create_casefile_respondent_details_restricted_information: true,
      create_casefile_respondent_details_restricted_information_reason: '   ',
    };
    const formSubmitSpy = vi.spyOn(component['formSubmit'], 'emit');
    fixture.detectChanges();

    component.handleFormSubmit(new SubmitEvent('submit', { cancelable: true }));
    fixture.detectChanges();

    expect(formSubmitSpy).not.toHaveBeenCalled();
    const expectedMessages = {
      create_casefile_respondent_details_first_names: 'Enter respondent’s first name(s)',
      create_casefile_respondent_details_last_name: 'Enter respondent’s last name',
      create_casefile_respondent_details_alias_first_names_0: 'Enter alias 1 first name(s)',
      create_casefile_respondent_details_alias_last_name_0: 'Enter alias 1 last name',
      create_casefile_respondent_details_address_line_1: 'Enter an address',
      create_casefile_respondent_details_third_party_name_or_organisation: 'Enter name or organisation',
      create_casefile_respondent_details_third_party_relationship: 'Enter relationship to the respondent',
      create_casefile_respondent_details_third_party_address_line_1: 'Enter an address',
      create_casefile_respondent_details_employer_name: 'Enter employer name',
      create_casefile_respondent_details_employer_address_line_1: 'Enter employer address',
      create_casefile_respondent_details_restricted_information_reason:
        'Enter a reason why the respondent’s personal information should not be shared',
    } as const;

    for (const [controlName, message] of Object.entries(expectedMessages)) {
      expect(component.formControlErrorMessages[controlName]).toBe(message);
      expect(component.formErrorSummaryMessage).toContainEqual({ fieldId: controlName, message });
      expect(fixture.nativeElement.querySelector(`#${controlName}-error-message`)?.textContent).toContain(message);
    }
  });

  it('hydrates saved base, alias and selected branch state before first render', () => {
    component.initialFormData = {
      ...CASES_CREATE_CASEFILE_RESPONDENT_DETAILS_MOCKS.validFormData,
      create_casefile_respondent_details_aliases: [
        { firstNames: 'Alternative', lastName: 'Respondent' },
        { firstNames: 'Second', lastName: 'Alias' },
      ],
      create_casefile_respondent_details_send_correspondence_to_third_party: true,
      create_casefile_respondent_details_third_party_name_or_organisation: 'Support contact',
      create_casefile_respondent_details_third_party_relationship: 'Representative',
      create_casefile_respondent_details_third_party_address_line_1: '2 Test Street',
      create_casefile_respondent_details_third_party_country_id: 1,
    };
    fixture.detectChanges();

    expect(component.form.controls['create_casefile_respondent_details_first_names'].value).toBe('Test');
    expect(component.aliasControls).toHaveLength(2);
    expect(component.form.controls['create_casefile_respondent_details_aliases'].value).toEqual([
      {
        create_casefile_respondent_details_alias_first_names_0: 'Alternative',
        create_casefile_respondent_details_alias_last_name_0: 'Respondent',
      },
      {
        create_casefile_respondent_details_alias_first_names_1: 'Second',
        create_casefile_respondent_details_alias_last_name_1: 'Alias',
      },
    ]);
    expect(component.form.controls['create_casefile_respondent_details_third_party_name_or_organisation'].enabled).toBe(
      true,
    );
    expect(component.form.controls['create_casefile_respondent_details_third_party_name_or_organisation'].value).toBe(
      'Support contact',
    );
    expect(component.form.pristine).toBe(true);
  });

  it('removes all alias summary and form errors immediately when aliases are deselected', () => {
    component.initialFormData = {
      ...CASES_CREATE_CASEFILE_RESPONDENT_DETAILS_MOCKS.validFormData,
      create_casefile_respondent_details_aliases: [{ firstNames: '', lastName: '' }],
    };
    fixture.detectChanges();
    component.handleFormSubmit(new SubmitEvent('submit'));
    expect(component.formErrorSummaryMessage).toContainEqual({
      fieldId: 'create_casefile_respondent_details_alias_first_names_0',
      message: 'Enter alias 1 first name(s)',
    });

    component.form.controls['create_casefile_respondent_details_add_aliases'].setValue(false);

    expect(
      component.formErrorSummaryMessage.some((error) =>
        error.fieldId.startsWith('create_casefile_respondent_details_alias_'),
      ),
    ).toBe(false);
    expect(
      component.formErrors.some((error) => error.fieldId.startsWith('create_casefile_respondent_details_alias_')),
    ).toBe(false);
  });

  it('removes only the last alias errors and focuses the remaining alias when exactly two rows exist', async () => {
    component.initialFormData = {
      ...CASES_CREATE_CASEFILE_RESPONDENT_DETAILS_MOCKS.validFormData,
      create_casefile_respondent_details_aliases: [
        { firstNames: 'Alternative', lastName: 'Respondent' },
        { firstNames: '', lastName: '' },
      ],
    };
    fixture.detectChanges();
    component.handleFormSubmit(new SubmitEvent('submit'));
    expect(component.formErrorSummaryMessage).toContainEqual({
      fieldId: 'create_casefile_respondent_details_alias_last_name_1',
      message: 'Enter alias 2 last name',
    });

    component.removeAlias(1, 'create_casefile_respondent_details_aliases');

    expect(component.formErrorSummaryMessage.some((error) => error.fieldId.endsWith('_1'))).toBe(false);
    expect(component.formErrors.some((error) => error.fieldId.endsWith('_1'))).toBe(false);
    expect(component.aliasControls).toHaveLength(1);
    await vi.waitFor(() => {
      expect(document.activeElement).toBe(
        fixture.nativeElement.querySelector('#create_casefile_respondent_details_alias_first_names_0'),
      );
    });
  });

  it('cleans up a single removed alias without trying to focus a remaining row', () => {
    component.initialFormData = {
      ...CASES_CREATE_CASEFILE_RESPONDENT_DETAILS_MOCKS.validFormData,
      create_casefile_respondent_details_aliases: [{ firstNames: 'Alternative', lastName: 'Respondent' }],
    };
    const focusFirstAliasFieldSpy = vi.spyOn(
      component as unknown as { focusFirstAliasField: () => void },
      'focusFirstAliasField',
    );
    fixture.detectChanges();

    component.removeAlias(0, 'create_casefile_respondent_details_aliases');

    expect(component.aliasControls).toHaveLength(0);
    expect(focusFirstAliasFieldSpy).not.toHaveBeenCalled();
  });

  it('shows exact error-summary content when Return is submitted invalid', () => {
    fixture.detectChanges();

    component.handleFormSubmit(new SubmitEvent('submit', { cancelable: true }));
    fixture.detectChanges();

    expect(component.formControlErrorMessages['create_casefile_respondent_details_first_names']).toBe(
      'Enter respondent’s first name(s)',
    );
    expect(component.formErrorSummaryMessage).toContainEqual({
      fieldId: 'create_casefile_respondent_details_first_names',
      message: 'Enter respondent’s first name(s)',
    });
    expect(fixture.nativeElement.querySelector('opal-lib-govuk-error-summary')).toBeTruthy();
    expect(document.activeElement).toBe(fixture.nativeElement.querySelector('.govuk-error-summary'));
  });

  it('emits the typed raw value with nestedFlow false when Return is submitted valid', () => {
    component.initialFormData = CASES_CREATE_CASEFILE_RESPONDENT_DETAILS_MOCKS.validFormData;
    const formSubmitSpy = vi.spyOn(component['formSubmit'], 'emit');
    fixture.detectChanges();

    component.handleFormSubmit(new SubmitEvent('submit', { cancelable: true }));

    expect(formSubmitSpy).toHaveBeenCalledWith({
      formData: CASES_CREATE_CASEFILE_RESPONDENT_DETAILS_MOCKS.validFormData,
      nestedFlow: false,
    });
  });

  it('emits the rendered third-party Country selection as a number when Return is submitted', () => {
    component.initialFormData = {
      ...CASES_CREATE_CASEFILE_RESPONDENT_DETAILS_MOCKS.validFormData,
      create_casefile_respondent_details_send_correspondence_to_third_party: true,
      create_casefile_respondent_details_third_party_name_or_organisation: 'Support contact',
      create_casefile_respondent_details_third_party_relationship: 'Representative',
      create_casefile_respondent_details_third_party_address_line_1: '2 Test Street',
      create_casefile_respondent_details_third_party_country_id: null,
    };
    const formSubmitSpy = vi.spyOn(component['formSubmit'], 'emit');
    fixture.detectChanges();
    const select = fixture.nativeElement.querySelector(
      '#create_casefile_respondent_details_third_party_country_id',
    ) as HTMLSelectElement;
    select.value = '1';
    select.dispatchEvent(new Event('change'));

    (fixture.nativeElement.querySelector('#returnToCaseDetails') as HTMLButtonElement).click();

    expect(formSubmitSpy).toHaveBeenCalledOnce();
    const submittedCountryId =
      formSubmitSpy.mock.calls[0]?.[0]?.formData.create_casefile_respondent_details_third_party_country_id;
    expect(submittedCountryId).toBe(1);
    expect(typeof submittedCountryId).toBe('number');
  });

  it('keeps Country required and invalid when the supplied collections are empty', () => {
    component.countryAutocompleteItems = [];
    component.countrySelectOptions = [];
    fixture.detectChanges();

    expect(component.form.controls['create_casefile_respondent_details_country_id'].hasError('required')).toBe(true);
  });

  it('rejects hydrated Country IDs that are absent from empty collections without discarding them', () => {
    component.initialFormData = {
      ...CASES_CREATE_CASEFILE_RESPONDENT_DETAILS_MOCKS.validFormData,
      create_casefile_respondent_details_send_correspondence_to_third_party: true,
      create_casefile_respondent_details_third_party_name_or_organisation: 'Support contact',
      create_casefile_respondent_details_third_party_relationship: 'Representative',
      create_casefile_respondent_details_third_party_address_line_1: '2 Test Street',
      create_casefile_respondent_details_third_party_country_id: 1,
      create_casefile_respondent_details_add_employer_details: true,
      create_casefile_respondent_details_employer_name: 'Test employer',
      create_casefile_respondent_details_employer_address_line_1: '3 Test Street',
      create_casefile_respondent_details_employer_country_id: 1,
      create_casefile_respondent_details_restricted_information: true,
      create_casefile_respondent_details_restricted_information_reason: 'Court order',
    };
    component.countryAutocompleteItems = [];
    component.countrySelectOptions = [];
    const formSubmitSpy = vi.spyOn(component['formSubmit'], 'emit');
    fixture.detectChanges();

    component.handleFormSubmit(new SubmitEvent('submit', { cancelable: true }));

    expect(formSubmitSpy).not.toHaveBeenCalled();
    expect(component.form.controls['create_casefile_respondent_details_country_id'].value).toBe(1);
    expect(component.form.controls['create_casefile_respondent_details_third_party_country_id'].value).toBe(1);
    expect(component.form.controls['create_casefile_respondent_details_employer_country_id'].value).toBe(1);
    for (const countryControlName of [
      'create_casefile_respondent_details_country_id',
      'create_casefile_respondent_details_third_party_country_id',
      'create_casefile_respondent_details_employer_country_id',
    ]) {
      expect(component.formControlErrorMessages[countryControlName]).toBe('Select a country');
      expect(component.formErrorSummaryMessage).toContainEqual({
        fieldId: countryControlName,
        message: 'Select a country',
      });
    }
    expect(document.activeElement).toBe(fixture.nativeElement.querySelector('.govuk-error-summary'));
  });

  it('stops conditional branch updates after destruction', () => {
    fixture.detectChanges();

    const employerCheckbox = component.form.controls['create_casefile_respondent_details_add_employer_details'];
    const employerName = component.form.controls['create_casefile_respondent_details_employer_name'];

    fixture.destroy();
    employerCheckbox.setValue(true);

    expect(employerName.disabled).toBe(true);
  });

  it('points every conditional checkbox at the rendered ID', () => {
    component.initialFormData = {
      ...CASES_CREATE_CASEFILE_RESPONDENT_DETAILS_MOCKS.validFormData,
      create_casefile_respondent_details_send_correspondence_to_third_party: true,
      create_casefile_respondent_details_add_employer_details: true,
      create_casefile_respondent_details_restricted_information: true,
    };
    fixture.detectChanges();

    for (const [checkboxId, conditionalId] of [
      ['create_casefile_respondent_details_add_aliases', 'respondentAliasesConditional-conditional'],
      [
        'create_casefile_respondent_details_send_correspondence_to_third_party',
        'respondentThirdPartyConditional-conditional',
      ],
      ['create_casefile_respondent_details_add_employer_details', 'respondentEmployerConditional-conditional'],
      [
        'create_casefile_respondent_details_restricted_information',
        'respondentRestrictedInformationConditional-conditional',
      ],
    ]) {
      const checkbox = fixture.nativeElement.querySelector(`#${checkboxId}`) as HTMLInputElement;
      const conditional = fixture.nativeElement.querySelector(`#${conditionalId}`) as HTMLDivElement;
      expect(checkbox.getAttribute('data-aria-controls')).toBe(conditional.id);
    }
    expect(fixture.nativeElement.querySelector('#returnToCaseDetails')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('#cancelRespondentDetails')).toBeTruthy();
  });

  it('passes the respondent date of birth control to the age display', () => {
    fixture.detectChanges();

    const age = fixture.debugElement.query(By.directive(CasesDateOfBirthAgeComponent))
      .componentInstance as CasesDateOfBirthAgeComponent;
    expect(age.control).toBe(component.form.controls['create_casefile_respondent_details_date_of_birth']);
  });

  it('renders the alias conditional as a sibling of its checkbox component', () => {
    component.initialFormData = CASES_CREATE_CASEFILE_RESPONDENT_DETAILS_MOCKS.validFormData;
    fixture.detectChanges();

    const checkbox = fixture.nativeElement.querySelector(
      '#create_casefile_respondent_details_add_aliases',
    ) as HTMLInputElement;
    const checkboxHost = checkbox.closest('opal-lib-govuk-checkboxes') as HTMLElement;
    const conditional = fixture.nativeElement.querySelector('#respondentAliasesConditional-conditional') as HTMLElement;
    expect(checkbox.getAttribute('data-aria-controls')).toBe(conditional.id);
    expect(checkboxHost.nextElementSibling).toBe(conditional);
    expect(conditional.closest('opal-lib-govuk-checkboxes')).toBeNull();
  });

  it('renders the employer conditional as a sibling with a regular Country label', () => {
    component.initialFormData = {
      ...CASES_CREATE_CASEFILE_RESPONDENT_DETAILS_MOCKS.validFormData,
      create_casefile_respondent_details_add_employer_details: true,
      create_casefile_respondent_details_employer_name: 'Test employer',
      create_casefile_respondent_details_employer_address_line_1: '3 Test Street',
      create_casefile_respondent_details_employer_country_id: 1,
    };
    fixture.detectChanges();

    const checkbox = fixture.nativeElement.querySelector(
      '#create_casefile_respondent_details_add_employer_details',
    ) as HTMLInputElement;
    const checkboxHost = checkbox.closest('opal-lib-govuk-checkboxes') as HTMLElement;
    const conditional = fixture.nativeElement.querySelector(
      '#respondentEmployerConditional-conditional',
    ) as HTMLElement;
    expect(checkbox.getAttribute('data-aria-controls')).toBe(conditional.id);
    expect(checkboxHost.nextElementSibling).toBe(conditional);
    expect(conditional.closest('opal-lib-govuk-checkboxes')).toBeNull();

    const country = fixture.debugElement
      .queryAll(By.directive(AlphagovAccessibleAutocompleteComponent))
      .map(({ componentInstance }) => componentInstance as AlphagovAccessibleAutocompleteComponent)
      .find(({ inputId }) => inputId === 'create_casefile_respondent_details_employer_country_id');
    expect(country?.labelClasses).toBeUndefined();
  });
  it('keeps account-only alias metadata out of creation submissions', () => {
    component.initialFormData = {
      ...CASES_CREATE_CASEFILE_RESPONDENT_DETAILS_MOCKS.validFormData,
      create_casefile_respondent_details_add_aliases: true,
      create_casefile_respondent_details_aliases: [
        { firstNames: 'Alias', lastName: 'EXAMPLE', aliasId: 99, sequence: 4 },
      ],
    };
    const submitted = vi.fn();
    component['formSubmit'].subscribe(submitted);
    fixture.detectChanges();
    component.handleFormSubmit(new SubmitEvent('submit'));
    expect(submitted).toHaveBeenCalledWith(
      expect.objectContaining({
        formData: expect.objectContaining({
          create_casefile_respondent_details_aliases: [{ firstNames: 'Alias', lastName: 'EXAMPLE' }],
        }),
      }),
    );
  });

  it.each(['creation', 'account'])('keeps the %s calendar limit and text DOB rule aligned on leap day', (kind) => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2024, 1, 29, 12));
    try {
      fixture.componentRef.setInput(
        'context',
        kind === 'account' ? { kind, caption: 'Synthetic account', age: null } : { kind },
      );
      fixture.detectChanges();
      const picker = fixture.debugElement.query(By.directive(MojDatePickerComponent))
        .componentInstance as MojDatePickerComponent;
      expect(picker.maxDate).toBe(kind === 'account' ? '29/02/2024' : '28/02/2024');
      component.dateOfBirthControl.setValue('29/02/2024');
      expect(component.dateOfBirthControl.valid).toBe(kind === 'account');
      component.dateOfBirthControl.setValue('01/03/2024');
      expect(component.dateOfBirthControl.valid).toBe(false);
      component.dateOfBirthControl.setValue('29/02/2023');
      expect(component.dateOfBirthControl.valid).toBe(false);
      component.dateOfBirthControl.setValue('28/02/2024');
      expect(component.dateOfBirthControl.valid).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  it.each([
    ['account', '08/06/1982', '09/06/1982', true],
    ['account', '08/06/1982', '08/06/1982', false],
    ['account', null, '', false],
    ['creation', '08/06/1982', '09/06/1982', false],
  ] as const)(
    'reports unsaved edits in %s mode when the calendar goes from %s to %s',
    (mode, original, selected, dirty) => {
      if (mode === 'account')
        fixture.componentRef.setInput('context', { kind: 'account', caption: 'RM-TEST', age: null });
      component.initialFormData = { ...emptyFormData, create_casefile_respondent_details_date_of_birth: original };
      fixture.detectChanges();
      const unsaved = vi.fn();
      component['unsavedChanges'].subscribe(unsaved);

      fixture.debugElement.query(By.directive(MojDatePickerComponent)).triggerEventHandler('dateChange', selected);

      expect(component.dateOfBirthControl.value).toBe(selected);
      expect(component.dateOfBirthControl.touched).toBe(true);
      expect(component.dateOfBirthControl.dirty).toBe(dirty);
      expect(unsaved).toHaveBeenCalledWith(dirty);
    },
  );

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

  it('compares the rendered third-party select with its numeric entry and confirms the main country', () => {
    fixture.componentRef.setInput('context', { kind: 'account', caption: 'Synthetic', age: null });
    component.countrySelectOptions = [...component.countrySelectOptions, { name: 'France', value: 2 }];
    component.countryAutocompleteItems = [...component.countryAutocompleteItems, { name: 'France', value: 2 }];
    const { countryId, sendCorrespondenceToThirdParty, thirdPartyCountryId } = component.fieldNames;
    component.initialFormData = {
      ...emptyFormData,
      [countryId]: 1,
      [sendCorrespondenceToThirdParty]: true,
      [thirdPartyCountryId]: 1,
    };
    fixture.detectChanges();
    const unsaved = vi.spyOn(component['unsavedChanges'], 'emit');
    const select = fixture.nativeElement.querySelector('#' + thirdPartyCountryId) as HTMLSelectElement;
    for (const value of ['2', '1']) {
      select.value = value;
      select.dispatchEvent(new Event('change'));
      expect(component.form.get(thirdPartyCountryId)!.value).toBe(value);
      expect(unsaved).toHaveBeenLastCalledWith(value === '2');
    }
    const chooser = fixture.debugElement.query(By.directive(AlphagovAccessibleAutocompleteComponent)).componentInstance;
    chooser.handleOnConfirm('France');
    expect(unsaved).toHaveBeenLastCalledWith(true);
    chooser.handleOnConfirm('England');
    expect(unsaved).toHaveBeenLastCalledWith(false);
  });

  it('tracks deletion and order of saved alias groups until the original rows return', () => {
    fixture.componentRef.setInput('context', { kind: 'account', caption: 'Synthetic', age: null });
    const { addAliases, aliases } = component.fieldNames;
    component.initialFormData = {
      ...emptyFormData,
      [addAliases]: true,
      [aliases]: [
        { firstNames: 'One', lastName: 'EXAMPLE', aliasId: 12, sequence: 3 },
        { firstNames: 'Two', lastName: 'EXAMPLE', aliasId: 13, sequence: 4 },
      ],
    };
    fixture.detectChanges();
    const unsaved = vi.spyOn(component['unsavedChanges'], 'emit');
    const rows = component.form.get(aliases) as FormArray;
    const first = rows.at(0);
    rows.removeAt(0);
    expect(unsaved).toHaveBeenLastCalledWith(true);
    rows.insert(1, first);
    expect(unsaved).toHaveBeenLastCalledWith(true);
    rows.removeAt(1);
    rows.insert(0, first);
    expect(unsaved).toHaveBeenLastCalledWith(false);
  });

  describe('account amendment context', () => {
    beforeEach(() => {
      fixture.componentRef.setInput('context', { kind: 'account', caption: 'RM-TEST – Synthetic EXAMPLE', age: 43 });
      component.initialFormData = {
        ...CASES_CREATE_CASEFILE_RESPONDENT_DETAILS_MOCKS.validFormData,
        create_casefile_respondent_details_date_of_birth: '08/06/1982',
        create_casefile_respondent_details_add_aliases: true,
        create_casefile_respondent_details_aliases: [
          { firstNames: 'Alias', lastName: 'EXAMPLE', aliasId: 12, sequence: 3 },
        ],
      };
      fixture.detectChanges();
    });

    it('keeps an invalid name and whitespace independent and leaves Angular dirty on restore', () => {
      const unsaved = vi.spyOn(component['unsavedChanges'], 'emit');
      const { firstNames, otherEmailAddress } = component.fieldNames;
      const input = fixture.nativeElement.querySelector('#' + firstNames) as HTMLInputElement;
      const original = input.value;
      input.value = '';
      input.dispatchEvent(new Event('input'));
      expect(component.form.get(firstNames)!.invalid).toBe(true);
      expect(unsaved).toHaveBeenLastCalledWith(true);
      component.form.get(otherEmailAddress)!.setValue(' ');
      input.value = original;
      input.dispatchEvent(new Event('input'));
      expect(unsaved).toHaveBeenLastCalledWith(true);
      component.form.get(otherEmailAddress)!.setValue('');
      expect(unsaved).toHaveBeenLastCalledWith(false);
      expect(component.form.dirty).toBe(true);
    });

    it('clears a calendar warning when the original date returns', () => {
      const unsaved = vi.spyOn(component['unsavedChanges'], 'emit');
      const picker = fixture.debugElement.query(By.directive(MojDatePickerComponent));
      picker.triggerEventHandler('dateChange', '09/06/1982');
      expect(unsaved).toHaveBeenLastCalledWith(true);
      picker.triggerEventHandler('dateChange', '08/06/1982');
      expect(unsaved).toHaveBeenLastCalledWith(false);
      expect(component.dateOfBirthControl.dirty).toBe(true);
    });

    it('compares employer and restriction controls after checkbox resets', () => {
      const unsaved = vi.spyOn(component['unsavedChanges'], 'emit');
      const fields = component.fieldNames;
      for (const [toggle, detail] of [
        [fields.addEmployerDetails, fields.employerName],
        [fields.restrictedInformation, fields.restrictedInformationReason],
      ]) {
        component.form.get(toggle)!.setValue(true);
        expect(unsaved).toHaveBeenLastCalledWith(true);
        component.form.get(detail)!.setValue('Example');
        component.form.get(toggle)!.setValue(false);
        expect(component.form.get(detail)!.disabled).toBe(true);
        expect(unsaved).toHaveBeenLastCalledWith(false);
      }
    });

    it('restores a saved alias in place and after removing an extra blank, but not after recreation', () => {
      const unsaved = vi.spyOn(component['unsavedChanges'], 'emit');
      const { aliases, addAliases, aliasFirstNames, aliasLastName } = component.fieldNames;
      const first = component.form.get([aliases, 0, aliasFirstNames + '_0'])!;
      first.setValue('Edited');
      expect(unsaved).toHaveBeenLastCalledWith(true);
      first.setValue('Alias');
      expect(unsaved).toHaveBeenLastCalledWith(false);
      component.addAlias(1, aliases);
      expect(unsaved).toHaveBeenLastCalledWith(true);
      component.removeAlias(1, aliases);
      expect(unsaved).toHaveBeenLastCalledWith(false);
      component.form.get(addAliases)!.setValue(false);
      expect(unsaved).toHaveBeenLastCalledWith(true);
      component.form.get(addAliases)!.setValue(true);
      component.form
        .get([aliases, 0])!
        .patchValue({ [aliasFirstNames + '_0']: 'Alias', [aliasLastName + '_0']: 'EXAMPLE' });
      expect(unsaved).toHaveBeenLastCalledWith(true);
    });

    it('keeps existing IDs, uses account labels and never mounts the age calculator', () => {
      expect(fixture.nativeElement.querySelector('.govuk-caption-l').textContent).toContain('RM-TEST');
      expect(fixture.nativeElement.querySelector('#returnToCaseDetails').textContent).toContain('Save changes');
      expect(fixture.nativeElement.querySelector('#create_casefile_respondent_details_first_names')).not.toBeNull();
      expect(fixture.debugElement.query(By.directive(CasesDateOfBirthAgeComponent))).toBeNull();
      expect(fixture.nativeElement.textContent).toContain('UK National Insurance number');
      expect(component.accountAge()).toBe(43);
    });

    it('hides supplied age after a date edit, clear or invalid input, restoring it on revert', () => {
      for (const value of ['09/06/1982', '', 'invalid']) {
        component.dateOfBirthControl.setValue(value);
        expect(component.accountAge()).toBeNull();
      }
      component.dateOfBirthControl.setValue('08/06/1982');
      expect(component.accountAge()).toBe(43);
    });

    it('preserves alias identity through submit and never assigns it to a recreated row', () => {
      const submitted = vi.fn();
      component['formSubmit'].subscribe(submitted);
      component.handleFormSubmit(new SubmitEvent('submit'));
      expect(submitted).toHaveBeenLastCalledWith(
        expect.objectContaining({
          formData: expect.objectContaining({
            create_casefile_respondent_details_aliases: [
              { firstNames: 'Alias', lastName: 'EXAMPLE', aliasId: 12, sequence: 3 },
            ],
          }),
        }),
      );
      component.form.get('create_casefile_respondent_details_add_aliases')!.setValue(false);
      component.form.get('create_casefile_respondent_details_add_aliases')!.setValue(true);
      const group = component.form.get('create_casefile_respondent_details_aliases.0')!;
      group.patchValue({
        create_casefile_respondent_details_alias_first_names_0: 'New',
        create_casefile_respondent_details_alias_last_name_0: 'ROW',
      });
      component.handleFormSubmit(new SubmitEvent('submit'));
      expect(submitted).toHaveBeenLastCalledWith(
        expect.objectContaining({
          formData: expect.objectContaining({
            create_casefile_respondent_details_aliases: [{ firstNames: 'New', lastName: 'ROW' }],
          }),
        }),
      );
    });

    it('prevents a second submission while saving and keeps the form dirty until persistence', () => {
      const submitted = vi.fn();
      component['formSubmit'].subscribe(submitted);
      const unsaved = vi.spyOn(component['unsavedChanges'], 'emit');
      const firstNames = component.form.get(component.fieldNames.firstNames)!;
      const original = firstNames.value;
      firstNames.setValue('Changed');
      component.handleFormSubmit(new SubmitEvent('submit'));
      expect(submitted).toHaveBeenCalledTimes(1);
      expect(component['formSubmitted']).toBe(false);
      fixture.componentRef.setInput('pending', true);
      fixture.detectChanges();
      const values = component.form.getRawValue();
      expect(fixture.nativeElement.querySelector('form').hasAttribute('inert')).toBe(true);
      component.handleFormSubmit(new SubmitEvent('submit'));
      expect(submitted).toHaveBeenCalledTimes(1);
      expect(fixture.nativeElement.querySelector('#returnToCaseDetails').disabled).toBe(true);
      fixture.componentRef.setInput('pending', false);
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('form').hasAttribute('inert')).toBe(false);
      expect(component.form.getRawValue()).toEqual(values);
      expect(unsaved).toHaveBeenLastCalledWith(true);
      firstNames.setValue(original);
      expect(unsaved).toHaveBeenLastCalledWith(false);
    });
  });
});
