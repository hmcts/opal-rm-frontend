import { Component, signal } from '@angular/core';
import { By } from '@angular/platform-browser';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import type { AccountDetailsReadError } from '../../services/account-details-read.service';
import { AccountEditorShellComponent } from './account-editor-shell.component';

@Component({
  imports: [AccountEditorShellComponent],
  template: `<app-account-editor-shell
      [state]="state"
      [heading]="heading"
      [opening]="opening"
      [activityLabel]="activity"
      [returnLabel]="destination"
      alertId="error"
      savedPrefix="saved"
      savedMessage="Saved"
      returnPath="/details"
      [formTemplate]="form"
    />
    <ng-template #form>Editing</ng-template>`,
})
class ShellHost {
  heading = 'Change case type';
  activity?: string;
  destination?: string;
  opening = true;
  state = {
    entry: signal({ key: 1 }),
    pending: signal(false),
    error: signal<AccountDetailsReadError | null>(null),
    phase: signal<'editing' | 'saved'>('editing'),
  };
}

describe('Account editor labels', () => {
  it.each([
    'Respondent details',
    'Applicant details',
    'Minor creditor details',
    'Central authority details',
    'Change case type',
  ])('labels the opening, saving and return states of %s', (heading) => {
    const fixture = TestBed.createComponent(ShellHost);
    const host = fixture.componentInstance;
    const page: HTMLElement = fixture.nativeElement;
    const custom = heading === 'Change case type';
    host.heading = heading;
    if (custom) {
      host.activity = 'case type';
      host.destination = 'At a glance';
    }
    fixture.detectChanges();
    expect(page.querySelector('h1')?.textContent).toBe(heading);
    expect(page.querySelector('output')?.textContent).toBe('Loading ' + (custom ? 'case type' : heading));
    host.opening = false;
    host.state.pending.set(true);
    fixture.changeDetectorRef.markForCheck();
    fixture.detectChanges();
    expect(page.querySelector('output')?.textContent).toBe('Saving ' + (custom ? 'case type' : heading));
    host.state.pending.set(false);
    host.state.error.set({ title: 'Failed', message: 'Try again', operationId: 'SYN' });
    fixture.detectChanges();
    expect(fixture.debugElement.query(By.css('opal-lib-moj-alert')).componentInstance.ariaLabel).toBe(
      heading + '. Failed. Error code: SYN',
    );
    host.state.error.set(null);
    host.state.phase.set('saved');
    fixture.detectChanges();
    expect(page.querySelector('#account-editor-return')?.textContent?.trim()).toBe(
      'Return to ' + (custom ? 'At a glance' : heading),
    );
    expect(page.querySelector('#account-editor-return')?.getAttribute('href')).toBe('/details');
  });
});
