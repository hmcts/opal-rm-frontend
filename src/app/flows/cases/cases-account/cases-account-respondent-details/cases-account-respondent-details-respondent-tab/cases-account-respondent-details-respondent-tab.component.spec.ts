import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { RespondentAccountParty } from '../../../../services/opal-maintenance-service/interfaces/opal-maintenance-respondent-account.interface';
import {
  RESPONDENT_ACCOUNT_PARTY_MOCK,
  RESPONDENT_ACCOUNT_SPARSE_PARTY_MOCK,
} from '../../../../services/opal-maintenance-service/mocks/opal-maintenance-respondent-party.mock';
import { CasesAccountRespondentDetailsRespondentTabComponent } from './cases-account-respondent-details-respondent-tab.component';

describe('CasesAccountRespondentDetailsRespondentTabComponent', () => {
  let fixture: ComponentFixture<CasesAccountRespondentDetailsRespondentTabComponent>;

  function render(party: RespondentAccountParty, access: 'hidden' | 'allowed' | 'denied'): HTMLElement {
    fixture.componentRef.setInput('party', party);
    fixture.componentRef.setInput('changeAccess', access);
    fixture.detectChanges();
    return fixture.nativeElement;
  }

  function value(root: HTMLElement, section: string, label: string): Element | null | undefined {
    return Array.from(root.querySelectorAll(`#respondent-tab-${section}-heading dt`)).find(
      (term) => term.textContent.trim() === label,
    )?.nextElementSibling;
  }

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    fixture = TestBed.createComponent(CasesAccountRespondentDetailsRespondentTabComponent);
  });

  it('keeps contact addresses in service order and associates third-party and employment data with the correct card', () => {
    const root = render(RESPONDENT_ACCOUNT_PARTY_MOCK, 'allowed');
    const address = value(root, 'contact-details', 'Address');
    expect(Array.from(address?.children ?? []).map((line) => line.textContent.trim())).toEqual([
      '1 Example Road',
      'Synthetic Town',
      '00-001',
      'Poland',
    ]);
    expect(value(root, 'third-party-details', 'Relationship to respondent')?.textContent).toContain('Representative');
    expect(value(root, 'employment-details', 'Employee reference')?.textContent).toContain('EMPLOYER-1');
    expect(value(root, 'restrictions', 'Reason for restriction')?.textContent).toContain(
      'Synthetic restriction reason',
    );
    expect(root.querySelector('#respondent-tab-restrictions-change')?.getAttribute('href')).toBe(
      '/cases/account/respondent/11748/respondent/change#restrictions',
    );
  });

  it('keeps a named third party when its optional fields are blank or absent and renders a date without age', () => {
    const root = render(
      {
        ...RESPONDENT_ACCOUNT_SPARSE_PARTY_MOCK,
        dateOfBirth: '2000-02-29',
        thirdParty: { name: 'Example contact', relationship: ' ' },
      },
      'denied',
    );
    expect(value(root, 'party-details', 'Date of birth')?.textContent.trim()).toBe('29 February 2000');
    expect(value(root, 'third-party-details', 'Third party name')?.textContent).toContain('Example contact');
    expect(value(root, 'third-party-details', 'Relationship to respondent')?.textContent).toContain('No data');
    expect(value(root, 'third-party-details', 'Address')?.querySelector('[aria-hidden="true"]')?.textContent).toBe('—');
    expect(root.querySelector('#respondent-tab-employment-details-heading')?.textContent).toContain('None provided');
    expect(value(root, 'restrictions', 'Reason for restriction')).toBeUndefined();
    expect(root.querySelector('#respondent-tab-third-party-details-change')?.getAttribute('href')).toBe(
      '/cases/account/respondent/11748/respondent/change/permission-denied',
    );
  });
  it('shows None provided for an absent third party', () => {
    const root = render(RESPONDENT_ACCOUNT_SPARSE_PARTY_MOCK, 'hidden');
    expect(root.querySelector('#respondent-tab-third-party-details-heading')?.textContent).toContain('None provided');
    expect(root.querySelector('[id$="-change"]')).toBeNull();
  });
});
