import type { CasesMinorCreditorAccountContext } from './interfaces/cases-minor-creditor-account-context.interface';
import { By } from '@angular/platform-browser';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CasesAddressComponent } from '../cases-address/cases-address.component';
import { CasesBankDetailsComponent } from '../cases-bank-details/cases-bank-details.component';
import { CASES_MINOR_CREDITOR_FIELD_NAMES as F } from './constants/cases-minor-creditor-field-names.constant';
import type { ICasesMinorCreditorFormData } from './interfaces/cases-minor-creditor-form-data.interface';
import { EMPTY_MINOR_CREDITOR_FORM } from './constants/cases-minor-creditor-empty-form.constant';
import { CasesMinorCreditorDetailsFormComponent } from './cases-minor-creditor-details-form.component';

describe('CasesMinorCreditorDetailsFormComponent', () => {
  const countries = [{ name: 'United Kingdom', value: 826 }];

  const render = (initialFormData = { ...EMPTY_MINOR_CREDITOR_FORM }, context?: CasesMinorCreditorAccountContext) => {
    const fixture = TestBed.createComponent(CasesMinorCreditorDetailsFormComponent);
    if (context) fixture.componentRef.setInput('context', context);
    fixture.componentRef.setInput('initialFormData', initialFormData);
    fixture.componentRef.setInput('countryAutocompleteItems', countries);
    fixture.componentRef.setInput('countrySelectOptions', countries);
    fixture.detectChanges();
    return fixture;
  };

  const validOrganisationNone = (): ICasesMinorCreditorFormData => ({
    ...EMPTY_MINOR_CREDITOR_FORM,
    [F.creditorType]: 'organisation',
    [F.organisationName]: 'Example creditor',
    [F.addressLine1]: '1 Test Street',
    [F.countryId]: 826,
    [F.bankType]: 'none',
  });

  const submit = (fixture: ReturnType<typeof render>): void => {
    fixture.nativeElement
      .querySelector('form')
      .dispatchEvent(new SubmitEvent('submit', { bubbles: true, cancelable: true }));
    fixture.detectChanges();
  };

  beforeEach(async () => {
    document.body.classList.add('govuk-frontend-supported', 'js-enabled');
    Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', { configurable: true, value: vi.fn() });
    vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
    await TestBed.configureTestingModule({
      imports: [CasesMinorCreditorDetailsFormComponent],
      providers: [provideRouter([])],
    }).compileComponents();
  });

  afterEach(() => {
    Reflect.deleteProperty(HTMLElement.prototype, 'scrollIntoView');
    vi.restoreAllMocks();
  });

  it('renders the page structure and passes the canonical form contracts to the shared sections', () => {
    const fixture = render();
    const component = fixture.componentInstance;

    expect(fixture.nativeElement.querySelector('.govuk-caption-l').textContent.trim()).toBe('Order terms');
    expect(fixture.nativeElement.querySelector('h1').textContent.trim()).toBe('Minor creditor details');
    expect(fixture.nativeElement.querySelector(`#${F.creditorType}-individual`)).toBeInstanceOf(HTMLInputElement);
    expect(fixture.nativeElement.querySelector(`#${F.creditorType}-organisation`)).toBeInstanceOf(HTMLInputElement);

    const address = fixture.debugElement.query(By.directive(CasesAddressComponent))
      .componentInstance as CasesAddressComponent;
    expect(address.form).toBe(component.form);
    expect(address.fieldNames).toEqual({
      addressLine1: F.addressLine1,
      addressLine2: F.addressLine2,
      addressLine3: F.addressLine3,
      addressLine4: F.addressLine4,
      addressLine5: F.addressLine5,
      postalOrZipCode: F.postalOrZipCode,
      countryId: F.countryId,
    });
    expect(address.countryAutocompleteItems).toBe(countries);

    const bank = fixture.debugElement.query(By.directive(CasesBankDetailsComponent))
      .componentInstance as CasesBankDetailsComponent;
    expect(bank.form).toBe(component.form);
    expect(bank.layout).toEqual({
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
    });
    expect(bank.ukBankConditionalId).toBe('create_casefile_minor_creditor_uk_bank');
    expect(bank.nonUkBankConditionalId).toBe('create_casefile_minor_creditor_non_uk_bank');
  });

  it.each([
    ['individual', [F.title, F.firstNames, F.lastName]],
    ['organisation', [F.organisationName]],
  ] as const)('renders canonical IDs and names for every %s identity control', (creditorType, fields) => {
    const fixture = render({ ...validOrganisationNone(), [F.creditorType]: creditorType });
    for (const name of fields) {
      const control = fixture.nativeElement.querySelector(`#${name}`) as HTMLInputElement;
      expect(control).toBeInstanceOf(HTMLInputElement);
      expect(control.name).toBe(name);
      expect(fixture.nativeElement.querySelector(`label[for="${name}"]`)).not.toBeNull();
    }
  });

  it('keeps every identity aria-controls target present in empty and selected states', () => {
    const fixture = render();
    const assertTargets = (): void => {
      for (const creditorType of ['individual', 'organisation']) {
        const radio = fixture.nativeElement.querySelector(`#${F.creditorType}-${creditorType}`) as HTMLInputElement;
        const targetId = radio.getAttribute('aria-controls');
        expect(targetId).toBe(`create_casefile_minor_creditor_${creditorType}`);
        expect(fixture.nativeElement.querySelector(`#${targetId}`)).not.toBeNull();
      }
    };

    assertTargets();
    (fixture.nativeElement.querySelector(`#${F.creditorType}-individual`) as HTMLInputElement).click();
    fixture.detectChanges();
    assertTargets();
  });

  it('shows the three top-level errors in rendered order and does not submit an empty form', () => {
    const fixture = render();
    const emitted = vi.spyOn(fixture.componentInstance['formSubmit'], 'emit');

    submit(fixture);

    expect(emitted).not.toHaveBeenCalled();
    expect(fixture.nativeElement.textContent).toContain('Select minor creditor type');
    expect(fixture.nativeElement.textContent).toContain('Select a country');
    expect(fixture.nativeElement.textContent).toContain('Select an option');
    expect(fixture.componentInstance.formErrorSummaryMessage.map(({ fieldId }) => fieldId)).toEqual([
      F.creditorType,
      F.addressLine1,
      F.countryId,
      F.bankType,
    ]);
  });

  it('focuses the first radio or visible field from every error-summary link', async () => {
    const fixture = render();
    submit(fixture);
    await fixture.whenStable();
    fixture.detectChanges();
    const links = fixture.nativeElement.querySelectorAll(
      '.govuk-error-summary__list a',
    ) as NodeListOf<HTMLAnchorElement>;

    links[0].click();
    expect(document.activeElement?.id).toBe(`${F.creditorType}-individual`);
    links[1].click();
    expect(document.activeElement?.id).toBe(F.addressLine1);
    await vi.waitFor(() => {
      expect(fixture.nativeElement.querySelector(`#${F.countryId}-autocomplete`)).toBeInstanceOf(HTMLInputElement);
    });
    links[2].click();
    expect(document.activeElement?.id).toBe(`${F.countryId}-autocomplete`);
    links[3].click();
    expect(document.activeElement?.id).toBe(`${F.bankType}-uk`);
  });

  it('renders only the selected identity branch and clears its values and errors when type changes', () => {
    const fixture = render({
      ...validOrganisationNone(),
      [F.creditorType]: 'individual',
      [F.organisationName]: null,
      [F.firstNames]: 'Example',
      [F.lastName]: '',
    });
    const component = fixture.componentInstance;

    submit(fixture);
    expect(fixture.nativeElement.querySelector(`#${F.firstNames}`)).toBeInstanceOf(HTMLInputElement);
    expect(fixture.nativeElement.querySelector(`#${F.organisationName}`)).toBeNull();
    expect(component.formControlErrorMessages[F.lastName]).toBe('Enter minor creditor last name');

    (fixture.nativeElement.querySelector(`#${F.creditorType}-organisation`) as HTMLInputElement).click();
    fixture.detectChanges();

    expect(component.form.controls[F.firstNames].value).toBeNull();
    expect(component.form.controls[F.firstNames].disabled).toBe(true);
    expect(component.formControlErrorMessages[F.lastName]).toBeNull();
    expect(component.formErrorSummaryMessage.some(({ fieldId }) => fieldId === F.lastName)).toBe(false);
    expect(fixture.nativeElement.querySelector(`#${F.firstNames}`)).toBeNull();
    expect(fixture.nativeElement.querySelector(`#${F.organisationName}`)).toBeInstanceOf(HTMLInputElement);
  });

  it.each([
    ['uk', F.ukNameOnAccount, 'Enter name on account'],
    ['non-uk', F.nonUkNameOnAccount, 'Enter name on account'],
  ] as const)('validates the selected %s bank branch', (bankType, requiredField, expectedError) => {
    const fixture = render({ ...validOrganisationNone(), [F.bankType]: bankType });

    submit(fixture);

    expect(fixture.componentInstance.formControlErrorMessages[requiredField]).toBe(expectedError);
    expect(fixture.nativeElement.querySelector(`#${requiredField}`)).toBeInstanceOf(HTMLInputElement);
  });

  it('clears deselected bank values and errors while preserving identity and address', () => {
    const fixture = render({
      ...validOrganisationNone(),
      [F.bankType]: 'uk',
      [F.ukNameOnAccount]: 'Example creditor',
      [F.ukSortCode]: '001122',
      [F.ukAccountNumber]: '00112233',
      [F.ukPaymentReference]: '',
    });
    const component = fixture.componentInstance;
    submit(fixture);
    expect(component.formControlErrorMessages[F.ukPaymentReference]).toBe('Enter UK bank account payment reference');

    component.form.controls[F.bankType].setValue('none');
    fixture.detectChanges();

    expect(component.form.controls[F.ukNameOnAccount].value).toBeNull();
    expect(component.form.controls[F.ukNameOnAccount].disabled).toBe(true);
    expect(component.formControlErrorMessages[F.ukPaymentReference]).toBeNull();
    expect(component.form.controls[F.organisationName].value).toBe('Example creditor');
    expect(component.form.controls[F.addressLine1].value).toBe('1 Test Street');
    expect((fixture.nativeElement.querySelector(`#${F.ukNameOnAccount}`) as HTMLInputElement).disabled).toBe(true);
    expect((fixture.nativeElement.querySelector(`#${F.nonUkNameOnAccount}`) as HTMLInputElement).disabled).toBe(true);
  });

  it('restores saved selected branches before first render without clearing them', () => {
    const fixture = render({
      ...validOrganisationNone(),
      [F.creditorType]: 'individual',
      [F.organisationName]: null,
      [F.title]: 'Mx',
      [F.firstNames]: 'Alex',
      [F.lastName]: 'Example',
      [F.bankType]: 'non-uk',
      [F.nonUkNameOnAccount]: 'Alex Example',
      [F.nonUkPaymentReference]: 'REF001',
      [F.nonUkIban]: 'GB00TEST',
    });

    expect(fixture.componentInstance.form.getRawValue()).toMatchObject({
      [F.creditorType]: 'individual',
      [F.firstNames]: 'Alex',
      [F.lastName]: 'Example',
      [F.bankType]: 'non-uk',
      [F.nonUkNameOnAccount]: 'Alex Example',
      [F.nonUkPaymentReference]: 'REF001',
      [F.nonUkIban]: 'GB00TEST',
    });
    expect((fixture.nativeElement.querySelector(`#${F.firstNames}`) as HTMLInputElement).value).toBe('Alex');
    expect((fixture.nativeElement.querySelector(`#${F.nonUkIban}`) as HTMLInputElement).value).toBe('GB00TEST');
    expect(fixture.componentInstance.form.pristine).toBe(true);
  });

  it('keeps entered values after an invalid submission', () => {
    const fixture = render();
    fixture.componentInstance.form.controls[F.creditorType].setValue('organisation');
    fixture.detectChanges();
    fixture.componentInstance.form.controls[F.organisationName].setValue('Typed creditor');

    submit(fixture);

    expect((fixture.nativeElement.querySelector(`#${F.organisationName}`) as HTMLInputElement).value).toBe(
      'Typed creditor',
    );
  });

  it('emits complete raw form data with nestedFlow false for a valid form', () => {
    const fixture = render(validOrganisationNone());
    const emitted = vi.spyOn(fixture.componentInstance['formSubmit'], 'emit');

    submit(fixture);

    expect(emitted).toHaveBeenCalledWith({ formData: validOrganisationNone(), nestedFlow: false });
  });

  it('rebases the dirty baseline after accepted data and reports later edits as unsaved', () => {
    const fixture = render(validOrganisationNone());
    const unsaved = vi.spyOn(fixture.componentInstance['unsavedChanges'], 'emit');

    fixture.componentInstance.form.controls[F.organisationName].setValue('Changed before save');
    expect(unsaved).toHaveBeenLastCalledWith(true);

    fixture.componentInstance.acceptSavedData({
      ...validOrganisationNone(),
      [F.organisationName]: 'Changed before save',
    });
    expect(unsaved).toHaveBeenLastCalledWith(false);
    expect(fixture.componentInstance.form.pristine).toBe(true);

    fixture.componentInstance.form.controls[F.organisationName].setValue('Changed after save');
    expect(unsaved).toHaveBeenLastCalledWith(true);
  });

  it('keeps the form dirty after a successful submission proposal until the parent accepts it', () => {
    const fixture = render(validOrganisationNone());
    const unsaved = vi.spyOn(fixture.componentInstance['unsavedChanges'], 'emit');
    fixture.componentInstance.form.controls[F.organisationName].setValue('Changed creditor');

    submit(fixture);
    fixture.componentInstance.form.controls[F.addressLine1].setValue('2 Test Street');

    expect(unsaved).toHaveBeenLastCalledWith(true);
  });

  it('emits cancel without mutating the form', () => {
    const fixture = render(validOrganisationNone());
    const emitted = vi.spyOn(fixture.componentInstance.cancel, 'emit');

    (fixture.nativeElement.querySelector('#create_casefile_minor_creditor_cancel a') as HTMLAnchorElement).click();

    expect(emitted).toHaveBeenCalledOnce();
    expect(fixture.componentInstance.form.getRawValue()).toEqual(validOrganisationNone());
  });

  it('compares normalised valid values and retains raw invalid edits when checking for unsaved changes', () => {
    const fixture = render({
      ...validOrganisationNone(),
      [F.bankType]: 'uk',
      [F.ukNameOnAccount]: 'Test payee',
      [F.ukAccountNumber]: '00001234',
      [F.ukPaymentReference]: 'Test payment',
      [F.ukSortCode]: '001122',
    });
    const component = fixture.componentInstance;
    const changed = vi.spyOn(component['unsavedChanges'], 'emit');
    const controls = component.form.controls;
    controls[F.ukSortCode].setValue('00-11-22');
    controls[F.countryId].setValue('826');
    controls[F.addressLine2].setValue('  ');
    controls[F.organisationName].setValue(' Example creditor ');
    expect(changed).toHaveBeenLastCalledWith(false);
    controls[F.ukSortCode].setValue('00-11-');
    expect(changed).toHaveBeenLastCalledWith(true);
    controls[F.ukSortCode].setValue('001122');
    expect(changed).toHaveBeenLastCalledWith(false);
    controls[F.bankType].setValue('none');
    expect(changed).toHaveBeenLastCalledWith(true);
  });

  describe('account mode', () => {
    const account = (
      data = validOrganisationNone(),
      banking: CasesMinorCreditorAccountContext['banking'] = { access: 'editable', originalNonUkNumber: null },
    ) => render(data, { caption: 'Test account', banking, unavailableCountry: { id: 999, name: null } });

    it('uses the account caption, limits line 1 to 35 code points and requires an active selection', () => {
      const fixture = account({ ...validOrganisationNone(), [F.countryId]: null });
      const controls = fixture.componentInstance.form.controls;
      expect(fixture.nativeElement.textContent).toContain('Test account');
      expect(fixture.nativeElement.textContent).toContain('The previously selected country is no longer available.');
      expect(fixture.nativeElement.textContent).toContain('Save changes');
      expect(fixture.componentInstance.form.pristine).toBe(true);
      const boundary = 'A'.repeat(34) + '𠮷';
      controls[F.addressLine1].setValue(boundary);
      expect(controls[F.addressLine1].valid).toBe(true);
      controls[F.addressLine1].setValue(boundary + 'a');
      submit(fixture);
      expect(fixture.nativeElement.textContent).toContain('Address line 1 must be 35 characters or fewer');
      expect(fixture.nativeElement.textContent).toContain('Select a country');
      controls[F.countryId].setValue(826);
      fixture.detectChanges();
      expect(fixture.nativeElement.textContent).not.toContain('no longer available');
    });

    it.each([
      [F.firstNames, 45],
      [F.lastName, 45],
      [F.organisationName, 60],
    ] as const)('preserves the original %s only in the account editor', (field, length) => {
      const original = 'X'.repeat(length);
      const data: ICasesMinorCreditorFormData = {
        ...validOrganisationNone(),
        [F.creditorType]: field === F.organisationName ? 'organisation' : 'individual',
        [F.firstNames]: 'First',
        [F.lastName]: 'Last',
        [field]: original,
      };
      const { form } = account(data).componentInstance;
      const name = form.controls[field];
      expect(form.valid).toBe(true);
      form.controls[F.bankType].setValue('none');
      expect(name.valid).toBe(true);
      name.setValue('Y'.repeat(41));
      expect(name.hasError('maxlength')).toBe(true);
      name.setValue('Y'.repeat(40));
      expect(name.valid).toBe(true);
      name.setValue('  ');
      expect(name.hasError('required')).toBe(true);
      name.setValue(original);
      expect(name.valid).toBe(true);
      expect(render(data).componentInstance.form.controls[field].hasError('maxlength')).toBe(true);
    });

    it('keeps edits to the original identity for correction without validating it while inactive', () => {
      const { form } = account().componentInstance;
      const name = form.controls[F.organisationName];
      name.setValue('Amended organisation');
      form.controls[F.creditorType].setValue('individual');
      expect(name.disabled).toBe(true);
      expect(form.value[F.organisationName]).toBeUndefined();
      form.controls[F.firstNames].setValue('Proposed');
      form.controls[F.creditorType].setValue('organisation');
      expect(name.enabled).toBe(true);
      expect(name.value).toBe('Amended organisation');
      expect(form.controls[F.firstNames].value).toBeNull();
      expect(form.valid).toBe(true);
    });

    it('applies the name limit to a new identity after switching type', () => {
      const { form } = account({ ...validOrganisationNone(), [F.organisationName]: 'Z'.repeat(60) }).componentInstance;
      form.controls[F.creditorType].setValue('individual');
      form.controls[F.firstNames].setValue('Z'.repeat(60));
      expect(form.controls[F.firstNames].hasError('maxlength')).toBe(true);
    });

    it.each(['ACC-123', 'NONUK123', '1'.repeat(21)])(
      'validates only changes to the original Non-UK number %s',
      (original) => {
        const fixture = account(
          { ...validOrganisationNone(), [F.bankType]: 'non-uk', [F.nonUkAccountNumber]: original },
          { access: 'editable', originalNonUkNumber: original },
        );
        const controls = fixture.componentInstance.form.controls;
        const number = controls[F.nonUkAccountNumber];
        expect(number.valid).toBe(true);
        for (const value of ['NEW123', '1'.repeat(20), '1'.repeat(21) + '2', '', original]) {
          number.setValue(value);
          expect(number.valid).toBe(value === '' || value === original || value.length === 20);
        }
        controls[F.bankType].setValue('none');
        controls[F.bankType].setValue('non-uk');
        number.setValue('NEW123');
        expect(number.hasError('pattern')).toBe(true);
        number.setValue(original);
        expect(number.valid).toBe(true);
      },
    );

    it('excludes read-only banking even when a disabled control changes, and suppresses pending submissions', () => {
      const fixture = account(validOrganisationNone(), { access: 'withheld', label: 'UK bank account' });
      const component = fixture.componentInstance;
      const unsaved = vi.spyOn(component['unsavedChanges'], 'emit');
      expect(fixture.nativeElement.textContent).toContain('UK bank account');
      expect(fixture.nativeElement.textContent).toContain(
        'You do not have permission to view bank details on this account',
      );
      expect(fixture.debugElement.query(By.directive(CasesBankDetailsComponent))).toBeNull();
      expect(component.form.controls[F.bankType].disabled).toBe(true);
      component.form.controls[F.bankType].setValue('uk');
      expect(component.form.controls[F.ukNameOnAccount].disabled).toBe(true);
      expect(component.form.valid).toBe(true);
      expect(unsaved).not.toHaveBeenCalledWith(true);
      const emitted = vi.spyOn(component['formSubmit'], 'emit');
      fixture.componentRef.setInput('pending', true);
      fixture.detectChanges();
      submit(fixture);
      expect(fixture.nativeElement.querySelector('form').hasAttribute('inert')).toBe(true);
      expect(emitted).not.toHaveBeenCalled();
    });
  });
});
