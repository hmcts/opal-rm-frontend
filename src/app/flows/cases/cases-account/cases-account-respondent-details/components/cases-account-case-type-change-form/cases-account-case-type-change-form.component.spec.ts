import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it, vi } from 'vitest';
import { RESPONDENT_ACCOUNT_HEADER_MOCK as header } from '../../../../../services/opal-maintenance-service/mocks/opal-maintenance-respondent-account.mock';
import { CasesAccountCaseTypeChangeFormComponent } from './cases-account-case-type-change-form.component';

describe('Change case type form', () => {
  function open(caseType: typeof header.caseType) {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(CasesAccountCaseTypeChangeFormComponent);
    const form = fixture.componentInstance;
    const dirty = vi.fn();
    const submit = vi.fn();
    form['unsavedChanges'].subscribe(dirty);
    form.selection.subscribe(submit);
    fixture.componentRef.setInput('header', { ...header, caseType });
    fixture.componentRef.setInput('returnPath', '/details');
    fixture.detectChanges();
    const page: HTMLElement = fixture.nativeElement;
    const save = () => {
      page.querySelector('form')!.dispatchEvent(new SubmitEvent('submit', { cancelable: true }));
      fixture.detectChanges();
    };
    return { fixture, form, page, save, dirty, submit };
  }

  const choices = ['REMO In', 'REMO Out', 'REMO Out (CMS)'] as const;
  it.each([...choices, null])('opens %s with only the supported choices and no edit', (original) => {
    const { page, dirty } = open(original);
    expect(page.querySelector('legend')?.textContent?.trim()).toBe('Select a case type');
    const radios = Array.from(page.querySelectorAll<HTMLInputElement>('input'));
    expect(radios.map((radio) => radio.value)).toEqual(choices);
    expect(radios.filter((radio) => radio.checked).map((radio) => radio.value)).toEqual(original ? [original] : []);
    expect(dirty).not.toHaveBeenCalled();
  });

  it.each([null, '', 'REMO in', 'Unknown', 'REMO In ', 'other'])('blocks %s before comparing or writing', (attempt) => {
    const { form, page, save, submit } = open(null);
    form.form.controls.caseType.setValue(attempt as typeof header.caseType);
    save();
    expect(submit).not.toHaveBeenCalled();
    expect(page.querySelector('.govuk-error-summary a')?.textContent).toContain('Select case type');
    expect(page.querySelector('.govuk-error-message')?.textContent).toContain('Select case type');
  });

  it('publishes a change immediately, stays dirty on submit and clears protection on revert', () => {
    const { form, dirty, save, submit, fixture } = open('REMO In');
    const choice = form.form.controls.caseType;
    choice.setValue('REMO Out');
    expect(dirty).toHaveBeenLastCalledWith(true);
    save();
    expect(submit).toHaveBeenCalledWith('REMO Out');
    expect(dirty).toHaveBeenLastCalledWith(true);
    fixture.componentRef.setInput('pending', true);
    save();
    expect(submit).toHaveBeenCalledTimes(1);
    fixture.componentRef.setInput('pending', false);
    choice.setValue('REMO In');
    expect(dirty).toHaveBeenLastCalledWith(false);
  });

  it('clears a linked error when the first choice is made', () => {
    const { form, dirty, save, page, submit } = open(null);
    save();
    form.form.controls.caseType.setValue('REMO Out (CMS)');
    save();
    expect(page.querySelector('.govuk-error-message')).toBeNull();
    expect(submit).toHaveBeenCalledWith('REMO Out (CMS)');
    expect(dirty).toHaveBeenLastCalledWith(true);
  });
});
