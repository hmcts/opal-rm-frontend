import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AccountDetailsSummaryCardComponent } from './account-details-summary-card.component';

describe('AccountDetailsSummaryCardComponent', () => {
  function render(options: Record<string, unknown> = {}) {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(AccountDetailsSummaryCardComponent);
    const inputs = {
      idPrefix: 'account-contact',
      title: 'Contact details',
      rows: [{ label: 'Address', lines: ['First line', 'Second line'] }],
      ...options,
    };
    for (const [name, value] of Object.entries(inputs)) fixture.componentRef.setInput(name, value);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('renders a level-two heading, ordered address lines and a section-specific Change destination', () => {
    const page = render({ changeRoute: ['/account/42/change'], changeFragment: 'contact-details' });
    expect(page.querySelector('h2')?.textContent).toContain('Contact details');
    expect(Array.from(page.querySelectorAll('dd span')).map((line) => line.textContent)).toEqual([
      'First line',
      'Second line',
    ]);
    const change = page.querySelector('a');
    expect(change?.getAttribute('href')).toBe('/account/42/change#contact-details');
    expect(change?.textContent).toContain('Contact details');
    expect(page.querySelector('#account-contact-heading')).not.toBeNull();
  });

  it('supports level-three cards and the accessible empty-field marker without a Change action', () => {
    const page = render({ headingLevel: 3, rows: [{ label: 'Reference', lines: [] }] });
    expect(page.querySelector('h3')?.textContent).toContain('Contact details');
    expect(page.querySelector('dd')?.textContent).toContain('No data');
    expect(page.querySelector('dd [aria-hidden="true"]')?.textContent).toBe('—');
    expect(page.querySelector('a')).toBeNull();
  });

  it('distinguishes an absent group from withheld information', () => {
    const page = render({ rows: [] });
    expect(page.textContent).toContain('None provided');
    expect(page.querySelector('dl')).toBeNull();
  });

  it('shows the permission message instead of rows or a group-empty marker', () => {
    const page = render({ message: 'You do not have permission to view bank details on this account' });
    expect(page.textContent).toContain('You do not have permission');
    expect(page.textContent).not.toContain('None provided');
    expect(page.querySelector('dl')).toBeNull();
    expect(page.querySelector('a')).toBeNull();
  });
});

@Component({
  imports: [AccountDetailsSummaryCardComponent],
  template: `
    <app-account-details-summary-card idPrefix="combined-card" title="Combined card" [rows]="rows">
      <p id="leading-warning">Leading warning</p>
      <p accountDetailsCardFooter id="permission-message">Banking withheld</p>
    </app-account-details-summary-card>
  `,
})
class ProjectedCard {
  readonly rows = [{ label: 'Name', lines: ['Synthetic payee'] }];
}

describe('Account Details card projection', () => {
  it('retains leading content and rows while placing named trailing content after the list', () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(ProjectedCard);
    fixture.detectChanges();
    const page: HTMLElement = fixture.nativeElement;
    const list = page.querySelector('dl')!;
    const leading = page.querySelector('#leading-warning')!;
    const footer = page.querySelector('#permission-message')!;
    expect(list.textContent).toContain('Synthetic payee');
    expect(leading.compareDocumentPosition(list) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(list.compareDocumentPosition(footer) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(page.querySelectorAll('#permission-message')).toHaveLength(1);
  });
});
