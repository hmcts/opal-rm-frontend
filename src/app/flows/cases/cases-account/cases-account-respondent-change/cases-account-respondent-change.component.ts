import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { CasesRespondentDetailsFormComponent } from '../../components/cases-respondent-details-form/cases-respondent-details-form.component';
import type { ICasesRespondentDetailsFormData } from '../../components/cases-respondent-details-form/interfaces/cases-respondent-details-form-data.interface';
import { AccountEditorBaseComponent } from '../components/abstract/account-editor-base/account-editor-base.component';
import { ACCOUNT_DETAILS_BANNER_MESSAGES } from '../constants/account-details-banner-messages.constant';
import { AccountEditorShellComponent } from '../components/account-editor-shell/account-editor-shell.component';
import { RESPONDENT_ACCOUNT_ROUTE } from '../routing/constants/cases-account-routing-paths.constant';
import { RESPONDENT_ACTION_CANCEL_INFO } from '../routing/constants/respondent-action-cancel-info.constant';
import { RESPONDENT_CHANGE_SECTIONS } from '../routing/constants/respondent-change-sections.constant';
import type { RespondentAccountChangeEntry } from '../cases-account-respondent-details/interfaces/respondent-account-change-entry.interface';
import { RespondentAccountChangeStore } from '../cases-account-respondent-details/stores/respondent-account-change.store';

@Component({
  selector: 'app-cases-account-respondent-change',
  imports: [CasesRespondentDetailsFormComponent, AccountEditorShellComponent],
  templateUrl: './cases-account-respondent-change.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CasesAccountRespondentChangeComponent extends AccountEditorBaseComponent<
  RespondentAccountChangeEntry,
  ICasesRespondentDetailsFormData
> {
  protected readonly savedMessage = ACCOUNT_DETAILS_BANNER_MESSAGES.respondentUpdated;

  public constructor() {
    super(inject(RespondentAccountChangeStore), {
      dataKey: 'respondentChange',
      accountRoute: RESPONDENT_ACCOUNT_ROUTE,
      returnTab: 'respondent',
      navigationInfo: RESPONDENT_ACTION_CANCEL_INFO,
      alertId: 'respondent-change-error',
      sectionTarget: (fragment) => {
        const id =
          Object.values(RESPONDENT_CHANGE_SECTIONS).find((section) => section === fragment) ??
          RESPONDENT_CHANGE_SECTIONS.party;
        return `#create_casefile_respondent_details_${id.replaceAll('-', '_')}`;
      },
    });
  }
}
