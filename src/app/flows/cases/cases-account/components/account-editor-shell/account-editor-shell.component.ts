import { ChangeDetectionStrategy, Component, computed, input, output, TemplateRef } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import type { AccountEditorFacade } from '../../interfaces/account-editor-facade.interface';
import { AccountDetailsReadErrorComponent } from '../account-details-read-error/account-details-read-error.component';
import { AccountDetailsFreshnessComponent } from '../account-details-freshness/account-details-freshness.component';
@Component({
  selector: 'app-account-editor-shell',
  imports: [NgTemplateOutlet, AccountDetailsReadErrorComponent, AccountDetailsFreshnessComponent],
  templateUrl: './account-editor-shell.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AccountEditorShellComponent<Entry extends { key: number }> {
  readonly state = input.required<Pick<AccountEditorFacade<Entry, never>, 'entry' | 'pending' | 'phase' | 'error'>>();
  readonly opening = input.required<boolean>();
  readonly heading = input.required<string>();
  readonly activityLabel = input<string>();
  readonly returnLabel = input<string>();
  readonly alertId = input.required<string>();
  readonly savedPrefix = input.required<string>();
  readonly savedMessage = input.required<string>();
  readonly returnPath = input.required<string>();
  readonly formTemplate = input.required<TemplateRef<{ $implicit: Entry }>>();
  readonly returnToAccount = output<Event>();
  readonly entries = computed(() => {
    const entry = this.state().entry();
    return entry ? [{ key: entry.key, context: { $implicit: entry } }] : [];
  });
}
