import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { CasesCentralAuthorityFormComponent } from '../../components/cases-central-authority-form/cases-central-authority-form.component';
import type { AuthorityEditData } from '../../components/cases-central-authority-form/interfaces/cases-central-authority-form-data.interface';
import { AccountEditorBaseComponent } from '../components/abstract/account-editor-base/account-editor-base.component';
import { AccountEditorShellComponent } from '../components/account-editor-shell/account-editor-shell.component';
import { ACCOUNT_DETAILS_BANNER_MESSAGES } from '../constants/account-details-banner-messages.constant';
import type { AuthorityChangeEntry } from '../cases-account-respondent-details/interfaces/authority-change-entry.interface';
import { AUTHORITY_TAB } from '../routing/constants/respondent-account-tabs.constant';
import { RESPONDENT_ACCOUNT_ROUTE } from '../routing/constants/cases-account-routing-paths.constant';
import { RESPONDENT_ACTION_CANCEL_INFO } from '../routing/constants/respondent-action-cancel-info.constant';
import { AuthorityChangeStore } from '../cases-account-respondent-details/stores/authority-change.store';

@Component({
  selector: 'app-cases-account-authority-change',
  imports: [CasesCentralAuthorityFormComponent, AccountEditorShellComponent],
  templateUrl: './cases-account-authority-change.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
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
