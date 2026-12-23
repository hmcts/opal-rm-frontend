import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it, vi } from 'vitest';
import { RESPONDENT_ACCOUNT_HEADER_MOCK as header } from '../../../../../services/opal-maintenance-service/mocks/opal-maintenance-respondent-account.mock';
import { CasesAccountCommentChangeFormComponent } from './cases-account-comment-change-form.component';

describe('Respondent comment form', () => {
  function open(original = '') {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(CasesAccountCommentChangeFormComponent);
    const form = fixture.componentInstance;
    const submit = vi.fn();
    const dirty = vi.fn();
    form['unsavedChanges'].subscribe(dirty);
    form['formSubmit'].subscribe(submit);
    fixture.componentRef.setInput('original', original);
    fixture.componentRef.setInput('header', header);
    fixture.componentRef.setInput('returnPath', '/details');
    fixture.detectChanges();
    const page: HTMLElement = fixture.nativeElement;
    function save() {
      page.querySelector('form')!.dispatchEvent(new SubmitEvent('submit', { cancelable: true }));
      fixture.detectChanges();
    }
    return { fixture, control: form.form.controls.comment, dirty, submit, save, page };
  }

  it('prefills the actual value and compares trimmed text on edits, submit and revert', () => {
    const { control, dirty, page, save, submit } = open('First\nSecond');
    expect(page.querySelector('textarea')?.value).toBe('First\nSecond');
    expect(dirty).not.toHaveBeenCalled();
    control.setValue('First Second');
    expect(dirty).toHaveBeenLastCalledWith(true);
    save();
    expect(submit).toHaveBeenCalledOnce();
    expect(dirty).toHaveBeenLastCalledWith(true);
    control.setValue('  First\nSecond  ');
    expect(dirty).toHaveBeenLastCalledWith(false);
    control.setValue('  ');
    expect(dirty).toHaveBeenLastCalledWith(true);
  });

  it('does not emit a second submission when locked', () => {
    const { fixture, control, dirty, save, submit } = open();
    control.setValue('  ');
    expect(dirty).toHaveBeenLastCalledWith(false);
    fixture.componentRef.setInput('pending', true);
    save();
    expect(submit).not.toHaveBeenCalled();
  });

  it('validates the raw length before comparing and clears both errors on correction', () => {
    const { control, page, save, submit } = open('A'.repeat(1000));
    control.setValue(control.value + ' ');
    save();
    expect(submit).not.toHaveBeenCalled();
    const error = 'Comment must be 1,000 characters or fewer';
    expect(page.querySelector('.govuk-error-summary a')?.textContent).toContain(error);
    expect(page.querySelector('.govuk-error-message')?.textContent).toContain(error);
    control.setValue('B'.repeat(1000));
    save();
    expect(page.querySelector('.govuk-error-summary')).toBeNull();
    expect(page.querySelector('.govuk-error-message')).toBeNull();
    expect(submit).toHaveBeenCalledOnce();
  });
});
