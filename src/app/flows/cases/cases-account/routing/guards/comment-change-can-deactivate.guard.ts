import { inject } from '@angular/core';
import { createAccountEditorCanDeactivateGuard } from './account-editor-can-deactivate.guard';
import { CommentChangeStore } from '../../cases-account-respondent-details/stores/comment-change.store';

export const commentChangeCanDeactivateGuard = createAccountEditorCanDeactivateGuard(() => inject(CommentChangeStore));
