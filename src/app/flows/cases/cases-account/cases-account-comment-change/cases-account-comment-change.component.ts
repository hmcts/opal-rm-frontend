import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { AccountEditorBaseComponent } from '../components/abstract/account-editor-base/account-editor-base.component';
import { AccountEditorShellComponent } from '../components/account-editor-shell/account-editor-shell.component';
import { ACCOUNT_DETAILS_BANNER_MESSAGES } from '../constants/account-details-banner-messages.constant';
import type { CommentChangeEntry } from '../cases-account-respondent-details/interfaces/comment-change-entry.interface';
import { RESPONDENT_ACCOUNT_ROUTE } from '../routing/constants/cases-account-routing-paths.constant';
import { RESPONDENT_ACTION_CANCEL_INFO } from '../routing/constants/respondent-action-cancel-info.constant';
import { CommentChangeStore } from '../cases-account-respondent-details/stores/comment-change.store';
import { CasesAccountCommentChangeFormComponent } from './cases-account-comment-change-form/cases-account-comment-change-form.component';

@Component({
  selector: 'app-cases-account-comment-change',
  imports: [CasesAccountCommentChangeFormComponent, AccountEditorShellComponent],
  templateUrl: './cases-account-comment-change.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CasesAccountCommentChangeComponent extends AccountEditorBaseComponent<CommentChangeEntry, string> {
  protected readonly savedMessage = ACCOUNT_DETAILS_BANNER_MESSAGES.commentUpdated;

  public constructor() {
    super(inject(CommentChangeStore), {
      dataKey: 'commentChange',
      accountRoute: RESPONDENT_ACCOUNT_ROUTE,
      navigationInfo: RESPONDENT_ACTION_CANCEL_INFO,
      alertId: 'comment-change-error',
      sectionTarget: () => 'h1',
    });
  }

  protected saveComment(text: string, original: string): void {
    const formData = text.trim();
    if (formData === original) {
      void this.returnToAccount();
      return;
    }
    this.submit({ formData });
  }
}
