import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AccountDetailsActionPlaceholderComponent } from './account-details-action-placeholder.component';

describe('Account action placeholder presentation', () => {
  it('focuses its heading and keeps the caller return URL and fragment', async () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(AccountDetailsActionPlaceholderComponent);
    fixture.componentRef.setInput('heading', 'Change Applicant details');
    fixture.componentRef.setInput('linkId', 'applicant-change-return');
    fixture.componentRef.setInput('returnRoute', ['/cases/account/applicant', 11749, 'details']);
    fixture.componentRef.setInput('returnFragment', 'applicant');
    fixture.detectChanges();
    await fixture.whenStable();
    const heading = fixture.nativeElement.querySelector('h1');
    expect(document.activeElement).toBe(heading);
    expect(heading.textContent).toContain('Change Applicant details');
    const link = fixture.nativeElement.querySelector('#applicant-change-return');
    expect(link.getAttribute('href')).toBe('/cases/account/applicant/11749/details#applicant');
    expect(link.textContent).toContain('Cancel');
  });
});
