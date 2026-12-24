import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RESPONDENT_AUTHORITY_MOCKS as mocks } from '../../../../services/opal-maintenance-service/mocks/opal-maintenance-respondent-authority.mock';
import { CasesAccountRespondentDetailsAuthorityTabComponent } from './cases-account-respondent-details-authority-tab.component';

describe('CasesAccountRespondentDetailsAuthorityTabComponent', () => {
  it.each(['allowed', 'denied', 'hidden'])('renders the panel, headings and %s Change outcome', async (access) => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(CasesAccountRespondentDetailsAuthorityTabComponent);
    fixture.componentRef.setInput('authority', mocks.populated);
    fixture.componentRef.setInput('changeAccess', access);
    fixture.detectChanges();
    const host: HTMLElement = fixture.nativeElement;
    expect(host.querySelector('h2')?.textContent).toBe('Authority details');
    expect(host.querySelector('h3')?.textContent).toBe('Central authority details');
    expect(host.querySelector('hr')?.classList.contains('custom-section-break--4px')).toBe(true);
    const change = host.querySelector('a');
    if (access === 'hidden') expect(change).toBeNull();
    else
      expect(change?.getAttribute('href')).toBe(
        '/cases/account/respondent/11748/authority/change' + (access === 'denied' ? '/permission-denied' : ''),
      );
    expect(host.querySelectorAll('a')).toHaveLength(access === 'hidden' ? 0 : 1);
    expect(host.querySelectorAll('button, input, select')).toHaveLength(0);
    expect(host.textContent).toContain('Synthetic Central Authority');
  });
  it('retains the empty card and permitted Change while showing three accessible dashes', async () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(CasesAccountRespondentDetailsAuthorityTabComponent);
    fixture.componentRef.setInput('authority', mocks.retainedReferences);
    fixture.componentRef.setInput('changeAccess', 'allowed');
    fixture.detectChanges();
    const host: HTMLElement = fixture.nativeElement;
    expect(host.querySelectorAll('dd [aria-hidden="true"]')).toHaveLength(3);
    expect(host.querySelectorAll('dd .govuk-visually-hidden')).toHaveLength(3);
    expect(host.textContent).not.toContain('SYN-RETAINED');
    expect(host.textContent).not.toContain('None provided');
    expect(host.querySelector('a')).toBeTruthy();
  });
});
