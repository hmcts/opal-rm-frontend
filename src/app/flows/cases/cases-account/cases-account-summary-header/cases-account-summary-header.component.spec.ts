import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { CasesAccountSummaryHeaderComponent } from './cases-account-summary-header.component';

@Component({
  imports: [CasesAccountSummaryHeaderComponent],
  template: `
    <ng-template #payout>£0.00</ng-template>
    <app-cases-account-summary-header
      accountType="applicant"
      tagLabel="Applicant"
      tagClasses="govuk-tag"
      accountNumber="RA0011749"
      heading="Synthetic account"
      [noteLink]="note"
      [warning]="true"
      [confirmed]="true"
      [refreshDisabled]="true"
      [showFreshness]="true"
      savedMessage="Account note added."
      [savedConfirmation]="true"
      [payoutTemplate]="payout"
      [divider]="true"
    >
      <button accountActions id="action">More actions</button>
      <p accountMetrics id="metric">Balance</p>
    </app-cases-account-summary-header>
  `,
})
class SummaryHost {
  readonly note = { commands: ['/cases/account/applicant', 11749, 'note', 'add'], origin: {} };
}

describe('CasesAccountSummaryHeaderComponent', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
  });

  function createHeader() {
    const fixture = TestBed.createComponent(CasesAccountSummaryHeaderComponent);
    const ref = fixture.componentRef;
    ref.setInput('accountType', 'applicant');
    ref.setInput('tagLabel', null);
    ref.setInput('heading', 'Applicant account details');
    ref.setInput('warning', true);
    ref.setInput('confirmed', true);
    ref.setInput('refreshDisabled', false);
    ref.setInput('savedMessage', 'Account note added.');
    ref.setInput('savedConfirmation', true);
    return { fixture, ref, host: fixture.nativeElement as HTMLElement };
  }

  it('orders the Refresh messages, Save receipt, heading, actions, payout, metrics and divider', () => {
    const fixture = TestBed.createComponent(SummaryHost);
    fixture.detectChanges();
    const host: HTMLElement = fixture.nativeElement;
    const header = host.querySelector('header')!;
    const messages = host.querySelectorAll('app-account-details-freshness');
    expect(messages).toHaveLength(2);
    expect(header.querySelector('app-account-details-freshness')).toBeNull();
    expect(
      messages[0].querySelector('#applicant-account-freshness-warning #applicant-account-refresh')?.textContent,
    ).toBe('Refresh');
    expect(messages[0].querySelector('#applicant-account-freshness-confirmation')?.textContent).toContain(
      'Information is up to date',
    );
    expect(messages[1].querySelector('#applicant-saved-freshness-confirmation')?.textContent).toContain(
      'Account note added.',
    );
    expect(Array.from(host.querySelectorAll('button:not(#action)'), (button) => button.textContent)).toEqual([
      'Dismiss',
      'Dismiss',
    ]);

    const ordered = Array.from(
      host.querySelectorAll(
        'opal-lib-moj-alert, a, header, strong, .govuk-caption-l, h1, #action, #applicant-account-payout, #metric, hr',
      ),
    );
    expect(ordered.map((node) => node.id || node.localName)).toEqual([
      'applicant-account-freshness-warning',
      'applicant-account-refresh',
      'applicant-account-freshness-confirmation',
      'applicant-saved-freshness-confirmation',
      'applicant-account-header',
      'applicant-account-type',
      'applicant-account-number',
      'applicant-account-heading',
      'applicant-account-add-note',
      'action',
      'applicant-account-payout',
      'metric',
      'hr',
    ]);
    for (const node of ordered.slice(ordered.indexOf(header) + 1)) {
      expect(header.contains(node)).toBe(true);
    }
    expect(host.querySelector('#applicant-account-refresh')?.getAttribute('aria-disabled')).toBe('true');
    expect(header.querySelector('#applicant-account-number')?.textContent).toBe('RA0011749');
    expect(header.querySelector('strong')?.textContent?.trim()).toBe('Applicant');
    expect(header.querySelector('h1')?.textContent?.trim()).toBe('Synthetic account');
    expect(header.querySelector('a')?.textContent).toBe('Add account note');
    expect(header.querySelector('#applicant-account-payout')?.textContent?.trim()).toBe('£0.00');
    expect(header.querySelector('hr')?.getAttribute('aria-hidden')).toBe('true');
  });

  it('keeps the fallback heading and decorative divider while reads are hidden', () => {
    const { fixture, ref, host } = createHeader();
    ref.setInput('showFreshness', false);
    fixture.detectChanges();
    expect(host.querySelector('opal-lib-moj-alert')?.id).toBe('applicant-saved-freshness-confirmation');
    expect(host.querySelectorAll('app-account-details-freshness')).toHaveLength(1);
    const heading = host.querySelector('h1')!;
    expect(heading.textContent?.trim()).toBe('Applicant account details');
    expect(heading.hasAttribute('aria-describedby')).toBe(false);
    expect(
      host
        .querySelector('header')
        ?.querySelector('strong, .govuk-caption-l, a, button, opal-lib-custom-summary-metric-bar'),
    ).toBeNull();
    expect(host.querySelector('header hr')?.getAttribute('aria-hidden')).toBe('true');
  });

  it('omits the divider when switched off', () => {
    const { fixture, ref, host } = createHeader();
    ref.setInput('divider', false);
    ref.setInput('savedMessage', undefined);
    fixture.detectChanges();
    expect(host.querySelector('header h1')).not.toBeNull();
    expect(host.querySelector('hr')).toBeNull();
    expect(host.querySelector('#applicant-saved-freshness-confirmation')).toBeNull();
  });

  it('forwards Refresh and each Dismiss independently', () => {
    const { fixture, host } = createHeader();
    const events: string[] = [];
    fixture.componentInstance.refresh.subscribe(() => events.push('refresh'));
    fixture.componentInstance.dismissConfirmation.subscribe(() => events.push('dismiss read'));
    fixture.componentInstance.dismissSaved.subscribe(() => events.push('dismiss save'));
    fixture.detectChanges();

    host.querySelector<HTMLElement>('#applicant-account-refresh')!.click();
    expect(events).toEqual(['refresh']);
    host.querySelector<HTMLButtonElement>('#applicant-account-freshness-confirmation button')!.click();
    expect(events).toEqual(['refresh', 'dismiss read']);
    host.querySelector<HTMLButtonElement>('#applicant-saved-freshness-confirmation button')!.click();
    expect(events).toEqual(['refresh', 'dismiss read', 'dismiss save']);
  });
});
