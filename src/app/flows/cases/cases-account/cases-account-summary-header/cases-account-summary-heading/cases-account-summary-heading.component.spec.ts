import { TestBed } from '@angular/core/testing';
import { CasesAccountSummaryHeadingComponent } from './cases-account-summary-heading.component';

describe('CasesAccountSummaryHeadingComponent', () => {
  it('associates only a present caption with the single focusable heading', () => {
    const fixture = TestBed.createComponent(CasesAccountSummaryHeadingComponent);
    const host: HTMLElement = fixture.nativeElement;
    fixture.componentRef.setInput('idPrefix', 'respondent-account');
    fixture.componentRef.setInput('heading', 'Respondent account details');
    fixture.detectChanges();

    const heading = host.querySelector('h1')!;
    expect(heading.id).toBe('respondent-account-heading');
    expect(heading.tabIndex).toBe(-1);
    expect(heading.textContent?.trim()).toBe('Respondent account details');
    expect(heading.hasAttribute('aria-describedby')).toBe(false);
    expect(host.querySelector('.govuk-caption-l')).toBeNull();

    fixture.componentRef.setInput('accountNumber', 'RM0011748');
    fixture.componentRef.setInput('heading', 'Synthetic EXAMPLE');
    fixture.detectChanges();
    expect(host.querySelectorAll('h1')).toHaveLength(1);
    expect(heading.textContent?.trim()).toBe('Synthetic EXAMPLE');
    expect(heading.getAttribute('aria-describedby')).toBe('respondent-account-number');
    expect(host.querySelector('#respondent-account-number')?.textContent).toBe('RM0011748');

    fixture.componentRef.setInput('accountNumber', null);
    fixture.detectChanges();
    expect(heading.hasAttribute('aria-describedby')).toBe(false);
    expect(host.querySelector('#respondent-account-number')).toBeNull();
  });
});
