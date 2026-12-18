import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { MojAlertComponent } from '@hmcts/opal-frontend-common/components/moj/moj-alert';
import { describe, expect, it, vi } from 'vitest';
import { AccountDetailsFreshnessComponent } from './account-details-freshness.component';

describe('AccountDetailsFreshnessComponent', () => {
  it('preserves read confirmation and permits a separate save announcement', () => {
    const fixture = TestBed.createComponent(AccountDetailsFreshnessComponent);
    fixture.componentRef.setInput('idPrefix', 'test');
    fixture.componentRef.setInput('warning', true);
    fixture.componentRef.setInput('confirmed', true);
    fixture.componentRef.setInput('refreshDisabled', false);
    const refresh = vi.fn();
    fixture.componentInstance.refresh.subscribe(refresh);
    fixture.detectChanges();
    const expectBanner = (id: string, message: string) => {
      const banner = fixture.debugElement.query(By.css(id));
      expect(banner.injector.get(MojAlertComponent).ariaLabel).toBe(message);
      expect(banner.query(By.css('opal-lib-moj-alert-content-text')).nativeElement.textContent).toContain(message);
    };
    expectBanner('#test-freshness-warning', 'Some information on this page may be out of date.');
    expectBanner('#test-freshness-confirmation', 'Information is up to date');
    fixture.nativeElement.querySelector('#test-refresh').click();
    expect(refresh).toHaveBeenCalledOnce();
    fixture.componentRef.setInput('confirmationMessage', 'Respondent details updated.');
    fixture.detectChanges();
    expectBanner('#test-freshness-confirmation', 'Respondent details updated.');
  });
});
