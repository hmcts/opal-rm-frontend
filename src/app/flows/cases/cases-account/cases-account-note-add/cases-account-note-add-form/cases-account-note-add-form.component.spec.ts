import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it, vi } from 'vitest';
import { CasesAccountNoteAddFormComponent } from './cases-account-note-add-form.component';

describe('Account note form', () => {
  function open() {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(CasesAccountNoteAddFormComponent);
    const form = fixture.componentInstance;
    const submit = vi.fn(),
      dirty = vi.fn();
    form['unsavedChanges'].subscribe(dirty);
    form['formSubmit'].subscribe(submit);
    fixture.componentRef.setInput('account', { accountNumber: 'RM01', displayName: 'Example Ltd' });
    fixture.componentRef.setInput('returnPath', '/details');
    fixture.detectChanges();
    const page: HTMLElement = fixture.nativeElement;
    const field = page.querySelector('textarea')!;
    function save() {
      page.querySelector('form')!.dispatchEvent(new SubmitEvent('submit', { cancelable: true }));
      fixture.detectChanges();
    }
    return { page, field, submit, dirty, control: form.form.controls.note, save, fixture };
  }
  it('starts empty with a single labelled field, accessible count and bare cancel destination', () => {
    const { field, page, dirty } = open();
    expect(page.querySelector('h1')?.textContent).toBe('Add account note');
    expect(page.querySelector('.govuk-caption-l')?.textContent?.trim()).toBe('RM01 – Example Ltd');
    expect(page.querySelectorAll('textarea')).toHaveLength(1);
    expect(field).toMatchObject({ id: 'note', name: 'note', rows: 5, maxLength: 1000, value: '' });
    expect(field.labels[0].textContent?.trim()).toBe('Add account note');
    expect(field.getAttribute('aria-describedby')).toBe('note-hint note-with-hint-info');
    expect(page.querySelector('#note-hint')?.textContent?.trim()).toBe('You can view notes in account history');
    expect(page.querySelector('[aria-live="polite"]')?.textContent).toContain('1000 characters remaining');
    expect(page.querySelector('#cancel-note')?.getAttribute('href')).toBe('/details');
    expect(dirty).not.toHaveBeenCalled();
  });
  it.each([' ', '\t', '\n', '  A\nB !?<>  ', 'x'.repeat(999), 'x'.repeat(1000)])(
    'submits the exact value and remains dirty after submission %#',
    (note) => {
      const { control, dirty, submit, save } = open();
      control.setValue(note);
      save();
      expect(dirty).toHaveBeenLastCalledWith(true);
      expect(submit).toHaveBeenCalledExactlyOnceWith({ formData: { note }, nestedFlow: false });
      control.setValue('');
      expect(dirty).toHaveBeenLastCalledWith(false);
    },
  );
  it.each([
    ['', 'Add account note or click cancel to return'],
    ['x'.repeat(1001), 'Account note must be 1,000 characters or fewer'],
  ])('links the invalid field and clears both errors on correction %#', (value, error) => {
    const { page, field, control, save, submit, fixture } = open();
    control.setValue('x');
    control.setValue(value);
    save();
    expect(submit).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(page.querySelector('.govuk-error-summary'));
    expect(document.activeElement?.textContent).toContain('There is a problem');
    expect(field.getAttribute('aria-describedby')).toContain('note-error-message');
    expect(page.querySelector('#note-error-message')?.textContent).toContain(error);
    const link = page.querySelector<HTMLAnchorElement>('.govuk-error-summary a')!;
    expect(link.textContent).toContain(error);
    field.labels[0].scrollIntoView = vi.fn();
    link.click();
    expect(document.activeElement).toBe(field);
    control.setValue(' ');
    fixture.detectChanges();
    expect(page.querySelector('.govuk-error-summary')).toBeNull();
    expect(page.querySelector('.govuk-error-message')).toBeNull();
    save();
    expect(submit).toHaveBeenCalledOnce();
  });
  it('prevents locked and stale submissions before validation and focuses the stale warning', () => {
    const { fixture, page, submit, save } = open();
    fixture.componentRef.setInput('pending', true);
    fixture.detectChanges();
    save();
    expect(page.querySelector('form')?.hasAttribute('inert')).toBe(true);
    fixture.componentRef.setInput('pending', false);
    fixture.componentRef.setInput('stale', true);
    fixture.detectChanges();
    save();
    expect(document.activeElement?.id).toBe('account-note-freshness-warning');
    expect(page.querySelector('.govuk-error-summary')).toBeNull();
    expect(submit).not.toHaveBeenCalled();
  });
});
