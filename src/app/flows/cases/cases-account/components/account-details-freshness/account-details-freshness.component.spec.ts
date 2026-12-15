import { TestBed } from '@angular/core/testing';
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
    expect(fixture.nativeElement.textContent).toContain('Information is up to date');
    fixture.nativeElement.querySelector('#test-refresh').click();
    expect(refresh).toHaveBeenCalledOnce();
    fixture.componentRef.setInput('confirmationMessage', 'Respondent details updated.');
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Respondent details updated.');
    expect(fixture.nativeElement.textContent).toContain('Some information on this page may be out of date.');
  });
});
