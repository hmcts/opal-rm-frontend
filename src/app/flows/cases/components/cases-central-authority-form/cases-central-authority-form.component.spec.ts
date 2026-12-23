import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { AbstractFormBaseComponent } from '@hmcts/opal-frontend-common/components/abstract/abstract-form-base';
import { AlphagovAccessibleAutocompleteComponent } from '@hmcts/opal-frontend-common/components/alphagov/alphagov-accessible-autocomplete';
import type { IAlphagovAccessibleAutocompleteItem } from '@hmcts/opal-frontend-common/components/alphagov/alphagov-accessible-autocomplete/interfaces';
import { GovukTextInputComponent } from '@hmcts/opal-frontend-common/components/govuk/govuk-text-input';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CASES_CENTRAL_AUTHORITY_FIELD_NAMES as FIELD_NAMES } from './constants/cases-central-authority-field-names.constant';
import type { ICasesCentralAuthorityFormData } from './interfaces/cases-central-authority-form-data.interface';
import { CasesCentralAuthorityFormComponent } from './cases-central-authority-form.component';

describe('CasesCentralAuthorityFormComponent', () => {
  const centralAuthorityItems: IAlphagovAccessibleAutocompleteItem[] = [{ name: 'Central authority 901', value: 901 }];
  const defaultFormData: ICasesCentralAuthorityFormData = {
    [FIELD_NAMES.remoReference]: null,
    [FIELD_NAMES.centralAuthorityReference]: null,
    [FIELD_NAMES.majorCreditorId]: null,
  };

  let fixture: ComponentFixture<CasesCentralAuthorityFormComponent>;
  let component: CasesCentralAuthorityFormComponent;

  const createComponent = (initialFormData: ICasesCentralAuthorityFormData = defaultFormData): void => {
    fixture = TestBed.createComponent(CasesCentralAuthorityFormComponent);
    component = fixture.componentInstance;
    component.initialFormData = initialFormData;
    component.centralAuthorityAutocompleteItems = centralAuthorityItems;
  };

  beforeEach(async () => {
    document.body.classList.add('govuk-frontend-supported', 'js-enabled');
    vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
    Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', {
      configurable: true,
      value: vi.fn(),
    });
    await TestBed.configureTestingModule({
      imports: [CasesCentralAuthorityFormComponent],
      providers: [provideRouter([])],
    }).compileComponents();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    Reflect.deleteProperty(HTMLElement.prototype, 'scrollIntoView');
  });

  it('creates three optional typed controls and restores initial values', () => {
    createComponent({
      [FIELD_NAMES.remoReference]: 'REMO-1',
      [FIELD_NAMES.centralAuthorityReference]: 'CA-1',
      [FIELD_NAMES.majorCreditorId]: 901,
    });
    fixture.detectChanges();

    expect(component.form.getRawValue()).toEqual({
      [FIELD_NAMES.remoReference]: 'REMO-1',
      [FIELD_NAMES.centralAuthorityReference]: 'CA-1',
      [FIELD_NAMES.majorCreditorId]: 901,
    });
    expect(component.form.valid).toBe(true);
  });

  it('renders exact labels, canonical names, autocomplete items and actions', () => {
    createComponent();
    fixture.detectChanges();

    const textInputs = fixture.debugElement
      .queryAll(By.directive(GovukTextInputComponent))
      .map((debugElement) => debugElement.componentInstance as GovukTextInputComponent);
    const autocomplete = fixture.debugElement.query(By.directive(AlphagovAccessibleAutocompleteComponent))
      .componentInstance as AlphagovAccessibleAutocompleteComponent;

    expect(textInputs.map(({ labelText, inputId, inputName }) => ({ labelText, inputId, inputName }))).toEqual([
      { labelText: 'REMO reference', inputId: FIELD_NAMES.remoReference, inputName: FIELD_NAMES.remoReference },
      {
        labelText: 'Central authority reference',
        inputId: FIELD_NAMES.centralAuthorityReference,
        inputName: FIELD_NAMES.centralAuthorityReference,
      },
    ]);
    expect(autocomplete.labelText).toBe('Central Authority');
    expect(autocomplete.inputId).toBe(FIELD_NAMES.majorCreditorId);
    expect(autocomplete.inputName).toBe(FIELD_NAMES.majorCreditorId);
    expect(autocomplete.autoCompleteItems).toBe(centralAuthorityItems);
    expect(autocomplete.showAllValues).toBe(true);
    expect(fixture.nativeElement.querySelector('#returnToCaseDetails')?.textContent.trim()).toBe(
      'Return to case details',
    );
    expect(fixture.nativeElement.querySelector('#cancelCentralAuthority a')?.textContent.trim()).toBe('Cancel');
  });

  it('uses canonical identifiers without HTML maxlength attributes', () => {
    createComponent();
    fixture.detectChanges();

    const controls = Array.from(
      fixture.nativeElement.querySelectorAll('input, select, textarea') as NodeListOf<HTMLElement>,
    );

    expect(controls.map((control) => control.id)).toEqual(Object.values(FIELD_NAMES));
    expect(controls.map((control) => control.getAttribute('name'))).toEqual(Object.values(FIELD_NAMES));
    expect(controls.every((control) => !control.hasAttribute('maxlength'))).toBe(true);
  });

  it('prevents native submission and delegates valid form handling to the shared base', () => {
    createComponent();
    const sharedHandlerSpy = vi.spyOn(AbstractFormBaseComponent.prototype, 'handleFormSubmit');
    const event = new SubmitEvent('submit', { cancelable: true });
    fixture.detectChanges();

    component.handleFormSubmit(event);

    expect(event.defaultPrevented).toBe(true);
    expect(sharedHandlerSpy).toHaveBeenCalledWith(event);
  });

  it('keeps cleared initial authority changes unsaved after repeated empty confirmations', () => {
    createComponent({
      [FIELD_NAMES.remoReference]: null,
      [FIELD_NAMES.centralAuthorityReference]: null,
      [FIELD_NAMES.majorCreditorId]: 901,
    });
    fixture.detectChanges();
    const unsavedChangesSpy = vi.spyOn(component['unsavedChanges'], 'emit');
    const autocomplete = fixture.debugElement.query(By.directive(AlphagovAccessibleAutocompleteComponent))
      .componentInstance as AlphagovAccessibleAutocompleteComponent;
    const confirm = Reflect.get(autocomplete, 'handleOnConfirm') as (selectedName: string) => void;

    confirm.call(autocomplete, '');
    confirm.call(autocomplete, '');

    expect(component.form.controls[FIELD_NAMES.majorCreditorId].value).toBeNull();
    expect(component.form.pristine).toBe(true);
    expect(unsavedChangesSpy).toHaveBeenLastCalledWith(true);
  });

  it.each([
    [FIELD_NAMES.remoReference, 'x'.repeat(21), 'REMO reference must be 20 characters or fewer'],
    [
      FIELD_NAMES.centralAuthorityReference,
      'x'.repeat(51),
      'Central authority reference must be 50 characters or fewer',
    ],
  ] as const)('shows and links exact maximum-length errors for %s', (fieldName, value, message) => {
    createComponent();
    fixture.detectChanges();
    component.form.controls[fieldName].setValue(value);
    component.handleFormSubmit(new SubmitEvent('submit', { cancelable: true }));
    fixture.detectChanges();

    expect(component.formControlErrorMessages[fieldName]).toBe(message);
    expect(component.formErrorSummaryMessage).toContainEqual({ fieldId: fieldName, message });
    expect(document.activeElement).toBe(fixture.nativeElement.querySelector('.govuk-error-summary'));
    const summaryLink = fixture.nativeElement.querySelector('.govuk-error-summary__list a') as HTMLAnchorElement;
    expect(summaryLink.textContent?.trim()).toBe(message);
    summaryLink.click();
    expect(document.activeElement?.id).toBe(fieldName);
  });

  it('submits nullable optional values and emits Cancel', () => {
    createComponent();
    const unsavedChanges = vi.spyOn(component['unsavedChanges'], 'emit');
    const submit = vi.spyOn(component['formSubmit'], 'emit');
    const cancel = vi.spyOn(component.cancel, 'emit');
    fixture.detectChanges();

    component.handleFormSubmit(new SubmitEvent('submit', { cancelable: true }));
    (fixture.nativeElement.querySelector('#cancelCentralAuthority a') as HTMLAnchorElement).click();

    expect(unsavedChanges).toHaveBeenCalledWith(false);
    expect(submit).toHaveBeenCalledWith({
      formData: {
        [FIELD_NAMES.remoReference]: null,
        [FIELD_NAMES.centralAuthorityReference]: null,
        [FIELD_NAMES.majorCreditorId]: null,
      },
      nestedFlow: false,
    });
    expect(cancel).toHaveBeenCalledOnce();
  });

  it('submits uppercase REMO and central authority references entered through their inputs', () => {
    createComponent();
    const submit = vi.spyOn(component['formSubmit'], 'emit');
    fixture.detectChanges();
    const values = [
      [FIELD_NAMES.remoReference, 'remo-Ab12', 'REMO-AB12'],
      [FIELD_NAMES.centralAuthorityReference, 'authority-Ab12', 'AUTHORITY-AB12'],
    ] as const;
    for (const [fieldName, typed, expected] of values) {
      const input = fixture.nativeElement.querySelector(`#${fieldName}`) as HTMLInputElement;
      input.value = typed;
      input.dispatchEvent(new Event('input'));
      expect(input.value).toBe(expected);
    }
    fixture.nativeElement
      .querySelector('form')
      .dispatchEvent(new SubmitEvent('submit', { bubbles: true, cancelable: true }));
    expect(submit).toHaveBeenCalledWith({
      formData: {
        [FIELD_NAMES.remoReference]: 'REMO-AB12',
        [FIELD_NAMES.centralAuthorityReference]: 'AUTHORITY-AB12',
        [FIELD_NAMES.majorCreditorId]: null,
      },
      nestedFlow: false,
    });
  });

  it('preserves existing mixed-case authority references until they are edited', () => {
    createComponent({
      [FIELD_NAMES.remoReference]: 'remo-Ab12',
      [FIELD_NAMES.centralAuthorityReference]: 'authority-Ab12',
      [FIELD_NAMES.majorCreditorId]: null,
    });
    fixture.detectChanges();
    expect(component.form.getRawValue()).toEqual({
      [FIELD_NAMES.remoReference]: 'remo-Ab12',
      [FIELD_NAMES.centralAuthorityReference]: 'authority-Ab12',
      [FIELD_NAMES.majorCreditorId]: null,
    });
  });

  it('keeps a restored text edit dirty in Create Case File', () => {
    createComponent();
    const field = component.fieldNames.remoReference;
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

  describe('account mode', () => {
    function open(choice: number | null = 901) {
      createComponent({ ...defaultFormData, [FIELD_NAMES.majorCreditorId]: choice });
      component.accountMode = true;
      fixture.detectChanges();
      return vi.spyOn(component.accountSubmit, 'emit');
    }

    it('retains dirty state on submission, ignores a pending Save and emits Cancel', () => {
      const submit = open();
      const cancel = vi.spyOn(component.cancel, 'emit');
      const unsaved = vi.spyOn(component['unsavedChanges'], 'emit');
      const reference = component.form.controls[FIELD_NAMES.remoReference];
      reference.setValue('EDIT');
      expect(unsaved).toHaveBeenLastCalledWith(true);
      component.handleFormSubmit(new SubmitEvent('submit'));
      expect(component['hasUnsavedChanges']()).toBe(true);
      expect(submit).toHaveBeenCalledWith({ formData: { ...component.form.getRawValue(), authorityCleared: false } });
      component.pending = true;
      component.handleFormSubmit(new SubmitEvent('submit'));
      expect(submit).toHaveBeenCalledOnce();
      component.pending = false;
      expect(reference.value).toBe('EDIT');
      expect(unsaved).toHaveBeenLastCalledWith(true);
      reference.setValue('');
      expect(unsaved).toHaveBeenLastCalledWith(false);
      fixture.nativeElement.querySelector('.govuk-button-group a').click();
      expect(cancel).toHaveBeenCalledOnce();
    });

    it('requires both references to be restored, even when the first edit is invalid', () => {
      open();
      const unsaved = vi.spyOn(component['unsavedChanges'], 'emit');
      const remo = component.form.controls[FIELD_NAMES.remoReference];
      const reference = component.form.controls[FIELD_NAMES.centralAuthorityReference];
      remo.setValue('X'.repeat(21));
      expect(remo.invalid).toBe(true);
      expect(unsaved).toHaveBeenLastCalledWith(true);
      reference.setValue(' ');
      remo.setValue(null);
      expect(unsaved).toHaveBeenLastCalledWith(true);
      reference.setValue('');
      expect(unsaved).toHaveBeenLastCalledWith(false);
    });

    function activateOption(action: string) {
      const option = document.createElement('li');
      option.setAttribute('role', 'option');
      option.id = FIELD_NAMES.majorCreditorId + '-autocomplete__option--0';
      fixture.nativeElement.appendChild(option);
      if (action === 'click') option.click();
      else option.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'Enter' }));
    }

    it.each(['blur', 'click', 'Enter'])('clears the warning when %s resolves the original label', (action) => {
      const submit = open();
      const unsaved = vi.spyOn(component['unsavedChanges'], 'emit');
      const chooser = fixture.debugElement.query(By.directive(AlphagovAccessibleAutocompleteComponent));
      const field = document.createElement('input');
      chooser.nativeElement.appendChild(field);
      field.value = centralAuthorityItems[0].name;
      field.dispatchEvent(new Event('input', { bubbles: true }));
      expect(unsaved).toHaveBeenLastCalledWith(true);
      if (action !== 'blur') activateOption(action);
      const autocomplete = chooser.componentInstance as AlphagovAccessibleAutocompleteComponent;
      const confirm = Reflect.get(autocomplete, 'handleOnConfirm') as (label: string) => void;
      confirm.call(autocomplete, field.value);
      expect(component.form.valid).toBe(true);
      expect(unsaved).toHaveBeenLastCalledWith(false);
      component.handleFormSubmit(new SubmitEvent('submit'));
      expect(submit).toHaveBeenCalledWith({ formData: { ...component.initialFormData, authorityCleared: false } });
    });

    it('protects a lost confirmation from an empty entry and lets a resolved ID override stale intent', () => {
      open(null);
      const unsaved = vi.spyOn(component['unsavedChanges'], 'emit');
      const choice = component.form.controls[FIELD_NAMES.majorCreditorId];
      activateOption('click');
      choice.setValue(901);
      expect(unsaved).toHaveBeenLastCalledWith(true);
      choice.setValue(null);
      expect(choice.invalid).toBe(true);
      expect(unsaved).toHaveBeenLastCalledWith(true);
    });

    it('warns for a stale option until a valid original authority is restored', () => {
      const submit = open();
      const unsaved = vi.spyOn(component['unsavedChanges'], 'emit');
      const choice = component.form.controls[FIELD_NAMES.majorCreditorId];
      choice.setValue(999);
      expect(choice.hasError('invalidSelection')).toBe(true);
      expect(unsaved).toHaveBeenLastCalledWith(true);
      component.handleFormSubmit(new SubmitEvent('submit'));
      expect(submit).not.toHaveBeenCalled();
      choice.setValue(901);
      expect(unsaved).toHaveBeenLastCalledWith(false);
    });

    it.each(['input', 'option'])('commits the focused %s on activation before validating Save', (target) => {
      const submit = open(null);
      const actions = fixture.nativeElement.querySelector('.govuk-button-group');
      const save = actions.querySelector('button');
      const press = () => save.dispatchEvent(new MouseEvent('mousedown', { cancelable: true, bubbles: true }));
      expect(press()).toBe(true);
      const chooser = fixture.debugElement.query(By.directive(AlphagovAccessibleAutocompleteComponent)).nativeElement;
      const field = document.createElement('input');
      chooser.appendChild(field);
      field.value = centralAuthorityItems[0].name;
      field.dispatchEvent(new Event('input', { bubbles: true }));
      const focused = target === 'input' ? field : document.createElement('li');
      if (target === 'option') {
        focused.setAttribute('role', 'option');
        focused.tabIndex = -1;
        chooser.appendChild(focused);
      }
      const control = component.form.controls[FIELD_NAMES.majorCreditorId];
      focused.addEventListener('blur', () => control.setValue(901));
      focused.focus();
      expect(press()).toBe(false);
      expect(control.invalid).toBe(true);
      save.click();
      expect(submit).toHaveBeenCalledWith({
        formData: { ...defaultFormData, [FIELD_NAMES.majorCreditorId]: 901, authorityCleared: false },
      });
    });

    it.each([null, 901])('distinguishes a typo from a clear starting at %s', (choice) => {
      const submit = open(choice);
      const unsaved = vi.spyOn(component['unsavedChanges'], 'emit');
      const control = component.form.controls[FIELD_NAMES.majorCreditorId];
      const input = document.createElement('input');
      component.handleAuthorityInput(new Event('input'));
      input.addEventListener('input', (event) => component.handleAuthorityInput(event));
      input.value = 'Unknown';
      input.dispatchEvent(new Event('input'));
      expect(unsaved).toHaveBeenLastCalledWith(true);
      control.setValue(null);
      control.markAsPristine();
      expect(unsaved).toHaveBeenLastCalledWith(true);
      expect(component['hasUnsavedChanges']()).toBe(true);
      component.handleFormSubmit(new SubmitEvent('submit'));
      expect(submit).not.toHaveBeenCalled();
      expect(control.hasError('invalidSelection')).toBe(true);
      input.value = '';
      unsaved.mockClear();
      input.dispatchEvent(new Event('input'));
      expect(unsaved).toHaveBeenLastCalledWith(choice !== null);
      control.setValue(null);
      control.markAsPristine();
      expect(unsaved).toHaveBeenLastCalledWith(choice !== null);
      expect(component['hasUnsavedChanges']()).toBe(choice !== null);
      component.handleFormSubmit(new SubmitEvent('submit'));
      expect(submit).toHaveBeenCalledWith({ formData: { ...defaultFormData, authorityCleared: true } });
    });

    it('dismisses a highlighted option with Escape without treating browsing as an edit', () => {
      open(null);
      const unsaved = vi.spyOn(component['unsavedChanges'], 'emit');
      const host = fixture.nativeElement;
      const option = document.createElement('li');
      option.setAttribute('role', 'option');
      host.prepend(option);
      const escape = () => new KeyboardEvent('keydown', { key: 'Escape', bubbles: true });
      option.dispatchEvent(escape());
      const field = document.createElement('input');
      field.id = FIELD_NAMES.majorCreditorId + '-autocomplete';
      const reset = vi.fn();
      field.addEventListener('input', reset);
      host.prepend(field);
      field.dispatchEvent(escape());
      expect(reset).not.toHaveBeenCalled();
      option.dispatchEvent(escape());
      expect(document.activeElement).toBe(field);
      expect(reset).toHaveBeenCalledOnce();
      expect(unsaved).not.toHaveBeenCalledWith(true);
      expect(component['hasUnsavedChanges']()).toBe(false);
    });

    it('accepts a resolved ID on blur but blocks submission if the chooser loses the selection', () => {
      const submit = open(null);
      const field = document.createElement('input');
      field.addEventListener('input', (event) => component.handleAuthorityInput(event));
      field.value = 'Central authority';
      field.dispatchEvent(new Event('input'));
      const control = component.form.controls[FIELD_NAMES.majorCreditorId];
      expect(control.hasError('invalidSelection')).toBe(true);
      control.setValue(901);
      component.handleFormSubmit(new SubmitEvent('submit'));
      expect(submit).toHaveBeenCalledWith({
        formData: { ...defaultFormData, [FIELD_NAMES.majorCreditorId]: 901, authorityCleared: false },
      });
      control.setValue(null);
      component.handleFormSubmit(new SubmitEvent('submit'));
      expect(control.hasError('invalidSelection')).toBe(true);
      expect(submit).toHaveBeenCalledOnce();
    });

    it('restores unmatched text only into an empty replacement input', async () => {
      open();
      const host = fixture.nativeElement;
      const field = document.createElement('input');
      field.id = FIELD_NAMES.majorCreditorId + '-autocomplete';
      field.value = 'Unrecognised';
      field.addEventListener('input', (event) => component.handleAuthorityInput(event));
      field.dispatchEvent(new Event('input'));
      const replacement = document.createElement('input');
      replacement.id = field.id;
      host.prepend(replacement);
      await fixture.whenStable();
      expect(replacement.value).toBe('Unrecognised');
      const restore = vi.fn();
      replacement.addEventListener('input', restore);
      replacement.focus();
      replacement.blur();
      replacement.focus();
      expect(restore).toHaveBeenCalledOnce();
      replacement.value = 'Correcting';
      host.appendChild(document.createElement('span'));
      await fixture.whenStable();
      expect(replacement.value).toBe('Correcting');
    });

    it('requires an activated option and rejects a lost selection', () => {
      open();
      const choice = component.form.controls[FIELD_NAMES.majorCreditorId];
      choice.setValue(null);
      expect(choice.invalid).toBe(true);
      const option = document.createElement('li');
      option.setAttribute('role', 'option');
      option.id = FIELD_NAMES.majorCreditorId + '-autocomplete__option--0';
      fixture.nativeElement.appendChild(option);
      option.click();
      choice.setValue(901);
      expect(choice.valid).toBe(true);
      choice.setValue(null);
      expect(choice.invalid).toBe(true);
    });
  });
});
