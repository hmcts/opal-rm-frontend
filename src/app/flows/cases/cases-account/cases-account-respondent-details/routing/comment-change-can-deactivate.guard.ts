import { inject } from '@angular/core';
import { createAccountEditorCanDeactivateGuard } from '../../routing/account-editor-can-deactivate.guard';
import { CommentChangeStore } from '../stores/comment-change.store';

export const commentChangeCanDeactivateGuard = createAccountEditorCanDeactivateGuard(() => inject(CommentChangeStore));
