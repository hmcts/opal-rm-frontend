import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { CasesAccountPermissionDeniedContentComponent } from './cases-account-permission-denied-content.component';

describe('Account permission denial presentation', () => {
  it('focuses its heading and keeps the caller return URL and fragment', async () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(CasesAccountPermissionDeniedContentComponent);
    fixture.componentRef.setInput('heading', 'You do not have permission for this');
    fixture.componentRef.setInput('linkText', 'Go back');
    fixture.componentRef.setInput('linkId', 'applicant-change-return');
    fixture.componentRef.setInput('returnRoute', ['/cases/account/applicant', 11749, 'details']);
    fixture.componentRef.setInput('returnFragment', 'applicant');
    fixture.detectChanges();
    await fixture.whenStable();
    const heading = fixture.nativeElement.querySelector('h1');
    expect(document.activeElement).toBe(heading);
    expect(heading.textContent).toContain('You do not have permission for this');
    const link = fixture.nativeElement.querySelector('#applicant-change-return');
    expect(link.getAttribute('href')).toBe('/cases/account/applicant/11749/details#applicant');
    expect(link.textContent).toContain('Go back');
  });
});
