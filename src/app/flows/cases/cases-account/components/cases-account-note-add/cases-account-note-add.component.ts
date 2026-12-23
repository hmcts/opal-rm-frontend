import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ACCOUNT_DETAILS_BANNER_MESSAGES } from '../../constants/account-details-banner-messages.constant';
import type { AccountNoteAddEntry } from '../../interfaces/account-note-add-entry.interface';
import { ACCOUNT_NOTE_CONFIG } from '../../routing/account-note-add.resolver';
import { AccountNoteAddStore } from '../../stores/account-note-add.store';
import type { AccountNoteAction } from '../../types/account-note-action.type';
import { AccountEditorBaseComponent } from '../abstract/account-editor-base/account-editor-base.component';
import { AccountEditorShellComponent } from '../account-editor-shell/account-editor-shell.component';
import { CasesAccountNoteAddFormComponent } from '../cases-account-note-add-form/cases-account-note-add-form.component';

@Component({
  selector: 'app-cases-account-note-add',
  imports: [AccountEditorShellComponent, CasesAccountNoteAddFormComponent],
  templateUrl: './cases-account-note-add.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(window:beforeunload)': 'beforeUnload($event)' },
})
export class CasesAccountNoteAddComponent extends AccountEditorBaseComponent<AccountNoteAddEntry, AccountNoteAction> {
  protected readonly savedMessage = ACCOUNT_DETAILS_BANNER_MESSAGES.noteAdded;
  protected readonly note = inject(AccountNoteAddStore);

  public constructor() {
    const { accountRoute, navigationInfo } = inject(ACCOUNT_NOTE_CONFIG);
    super(inject(AccountNoteAddStore).editor, {
      dataKey: 'accountNoteAdd',
      accountRoute,
      navigationInfo,
      alertId: 'account-note-error',
      sectionTarget: () => 'h1',
    });
  }
}
