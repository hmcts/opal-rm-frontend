import { of } from 'rxjs';
import type {
  RespondentAccountAtAGlance,
  RespondentAccountHeaderSummary,
} from '../../../../services/opal-maintenance-service/interfaces/opal-maintenance-respondent-account.interface';
import { createAccountEditorResolver } from './account-editor.resolver';
import type { AccountDetailsRead } from '../../../../services/opal-maintenance-service/interfaces/opal-maintenance-account-read.interface';
import type { CommentChangeEntry } from '../../cases-account-respondent-details/interfaces/comment-change-entry.interface';
import {
  COMMENT_SEGMENT,
  RESPONDENT_ACCOUNT_ID_PARAM,
  RESPONDENT_ACCOUNT_ROUTE,
} from '../constants/cases-account-routing-paths.constant';

export function prepareCommentChange(
  id: number,
  header: RespondentAccountHeaderSummary,
  { body, etag }: AccountDetailsRead<RespondentAccountAtAGlance>,
): Omit<CommentChangeEntry, 'key'> {
  if (header.respondentAccountId !== id || body.respondentAccountId !== id || !etag?.trim()) {
    throw new Error('Invalid comment change context');
  }
  return { header, original: body.comment?.trim() ?? '', etag };
}

export const commentChangeResolver = createAccountEditorResolver(() => ({
  admission: {
    idParam: RESPONDENT_ACCOUNT_ID_PARAM,
    accountRoute: RESPONDENT_ACCOUNT_ROUTE,
    entity: COMMENT_SEGMENT,
    header: (service, id) => service.getRespondentAccountHeaderSummary(id),
  },
  readDetails: (service, header) => service.getRespondentAccountAtAGlance(header.respondentAccountId),
  readReferenceData: () => of(null),
  prepare: prepareCommentChange,
}));
