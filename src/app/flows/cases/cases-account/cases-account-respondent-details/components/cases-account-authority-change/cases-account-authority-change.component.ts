import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { CasesCentralAuthorityFormComponent } from '../../../../components/cases-central-authority-form/cases-central-authority-form.component';
import type { AuthorityEditData } from '../../../../components/cases-central-authority-form/interfaces/cases-central-authority-form-data.interface';
import { AccountEditorBaseComponent } from '../../../components/abstract/account-editor-base/account-editor-base.component';
import { AccountEditorShellComponent } from '../../../components/account-editor-shell/account-editor-shell.component';
import { ACCOUNT_DETAILS_BANNER_MESSAGES } from '../../../constants/account-details-banner-messages.constant';
import type { AuthorityChangeEntry } from '../../interfaces/authority-change-entry.interface';
import {
  AUTHORITY_TAB,
  RESPONDENT_ACCOUNT_ROUTE,
  RESPONDENT_ACTION_CANCEL_INFO,
} from '../../routing/cases-account-respondent-navigation';
import { AuthorityChangeStore } from '../../stores/authority-change.store';

@Component({
  selector: 'app-cases-account-authority-change',
  imports: [CasesCentralAuthorityFormComponent, AccountEditorShellComponent],
  templateUrl: './cases-account-authority-change.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(window:beforeunload)': 'beforeUnload($event)' },
})
export class CasesAccountAuthorityChangeComponent extends AccountEditorBaseComponent<
  AuthorityChangeEntry,
  AuthorityEditData
> {
  protected readonly savedMessage = ACCOUNT_DETAILS_BANNER_MESSAGES.authorityUpdated;

  public constructor() {
    super(inject(AuthorityChangeStore), {
      dataKey: 'authorityChange',
      accountRoute: RESPONDENT_ACCOUNT_ROUTE,
      returnTab: AUTHORITY_TAB,
      navigationInfo: RESPONDENT_ACTION_CANCEL_INFO,
      alertId: 'authority-change-error',
      sectionTarget: () => 'h1',
    });
  }
}
