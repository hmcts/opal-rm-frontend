import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { AccountEditorBaseComponent } from '../components/abstract/account-editor-base/account-editor-base.component';
import { AccountEditorShellComponent } from '../components/account-editor-shell/account-editor-shell.component';
import { ACCOUNT_DETAILS_BANNER_MESSAGES } from '../constants/account-details-banner-messages.constant';
import type { CaseTypeChangeEntry } from '../cases-account-respondent-details/interfaces/case-type-change-entry.interface';
import { RESPONDENT_ACCOUNT_ROUTE } from '../routing/constants/cases-account-routing-paths.constant';
import { RESPONDENT_ACTION_CANCEL_INFO } from '../routing/constants/respondent-action-cancel-info.constant';
import { CaseTypeChangeStore } from '../cases-account-respondent-details/stores/case-type-change.store';
import type { CaseType } from './types/case-type.type';
import { CasesAccountCaseTypeChangeFormComponent } from './cases-account-case-type-change-form/cases-account-case-type-change-form.component';

@Component({
  selector: 'app-cases-account-case-type-change',
  imports: [CasesAccountCaseTypeChangeFormComponent, AccountEditorShellComponent],
  templateUrl: './cases-account-case-type-change.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CasesAccountCaseTypeChangeComponent extends AccountEditorBaseComponent<CaseTypeChangeEntry, CaseType> {
  protected readonly savedMessage = ACCOUNT_DETAILS_BANNER_MESSAGES.caseTypeUpdated;

  public constructor() {
    super(inject(CaseTypeChangeStore), {
      dataKey: 'caseTypeChange',
      accountRoute: RESPONDENT_ACCOUNT_ROUTE,
      navigationInfo: RESPONDENT_ACTION_CANCEL_INFO,
      alertId: 'case-type-change-error',
      sectionTarget: () => 'h1',
    });
  }

  protected saveSelection(choice: CaseType, original: CaseType | null): void {
    if (choice === original) {
      void this.returnToAccount();
      return;
    }
    this.submit({ formData: choice });
  }
}
