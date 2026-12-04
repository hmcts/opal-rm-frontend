import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { MojAlertComponent } from '@hmcts/opal-frontend-common/components/moj/moj-alert';
import { AccountDetailsReadErrorComponent } from './account-details-read-error.component';

describe('AccountDetailsReadErrorComponent', () => {
  let fixture: ComponentFixture<AccountDetailsReadErrorComponent>;
  const title = 'Account details unavailable';
  const message = 'Try again later.';

  beforeEach(() => {
    fixture = TestBed.createComponent(AccountDetailsReadErrorComponent);
    fixture.componentRef.setInput('label', 'At a glance');
    fixture.componentRef.setInput('retryButtonId', 'account-retry-summary');
  });

  it('renders no alert or Retry button when the read has no error', () => {
    fixture.componentRef.setInput('failure', null);
    fixture.detectChanges();
    expect(fixture.debugElement.query(By.directive(MojAlertComponent))).toBeNull();
    expect(fixture.nativeElement.querySelector('button')).toBeNull();
  });

  it.each([null, 'ERR-123'])('renders the error and emits Retry with operation ID %s', (operationId) => {
    const retry = vi.fn();
    fixture.componentInstance.retry.subscribe(retry);
    fixture.componentRef.setInput('failure', { title, message, operationId });
    fixture.detectChanges();

    const alert: MojAlertComponent = fixture.debugElement.query(By.directive(MojAlertComponent)).componentInstance;
    const expectedAnnouncement = operationId
      ? 'error: At a glance. Account details unavailable. Error code: ERR-123'
      : 'error: At a glance. Account details unavailable';
    expect(alert.announcementMessage).toBe(expectedAnnouncement);

    const page: HTMLElement = fixture.nativeElement;
    const content = [...page.querySelectorAll('opal-lib-moj-alert-content-text')].map((element) =>
      element.textContent.trim(),
    );
    expect(page.querySelector('opal-lib-moj-alert-content-heading')?.textContent.trim()).toBe(title);
    expect(content).toEqual(operationId ? [message, 'Error code: ERR-123'] : [message]);
    const errorCode = page.querySelector('opal-lib-moj-alert-content-text > p.govuk-body-s');
    expect(errorCode?.textContent.trim() ?? null).toBe(operationId ? 'Error code: ERR-123' : null);

    const button = page.querySelector<HTMLButtonElement>('#account-retry-summary')!;
    expect(button.type).toBe('button');
    expect(button.getAttribute('aria-label')).toBe('Retry At a glance');
    button.click();
    expect(retry).toHaveBeenCalledOnce();
  });
});
