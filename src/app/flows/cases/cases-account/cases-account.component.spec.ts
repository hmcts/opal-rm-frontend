import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { CasesAccountComponent } from './cases-account.component';

@Component({ template: '' })
class OtherPage {
  readonly isDirty = true;
}

describe('CasesAccountComponent', () => {
  it('allows unloading before activation, on a non-editor and after deactivation', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'account', component: CasesAccountComponent, children: [{ path: 'other', component: OtherPage }] },
        ]),
      ],
    });
    const harness = await RouterTestingHarness.create('/account');
    const unload = () => window.dispatchEvent(new Event('beforeunload', { cancelable: true }));
    expect(unload()).toBe(true);
    await harness.navigateByUrl('/account/other');
    expect(unload()).toBe(true);
    await harness.navigateByUrl('/account');
    expect(unload()).toBe(true);
  });
});
