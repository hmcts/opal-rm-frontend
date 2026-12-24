import type { RespondentAccountHeaderSummary } from '../../../../services/opal-maintenance-service/interfaces/opal-maintenance-respondent-account.interface';
import { createAccountEditorResolver } from './account-editor.resolver';
import type { AccountDetailsRead } from '../../../../services/opal-maintenance-service/interfaces/opal-maintenance-account-read.interface';
import type { CaseTypeChangeEntry } from '../../cases-account-respondent-details/interfaces/case-type-change-entry.interface';
import {
  CASE_TYPE_SEGMENT,
  RESPONDENT_ACCOUNT_ID_PARAM,
  RESPONDENT_ACCOUNT_ROUTE,
} from '../constants/cases-account-routing-paths.constant';

export function prepareCaseTypeChange(
  id: number,
  { body, etag }: AccountDetailsRead<RespondentAccountHeaderSummary>,
): Omit<CaseTypeChangeEntry, 'key'> {
  if (body.respondentAccountId !== id || !etag?.trim()) throw new Error('Invalid case type change context');
  return { header: body, etag };
}

export const caseTypeChangeResolver = createAccountEditorResolver<
  RespondentAccountHeaderSummary,
  never,
  CaseTypeChangeEntry,
  never
>(() => ({
  admission: {
    idParam: RESPONDENT_ACCOUNT_ID_PARAM,
    accountRoute: RESPONDENT_ACCOUNT_ROUTE,
    entity: CASE_TYPE_SEGMENT,
    header: (service, id) => service.getRespondentAccountHeaderSummary(id),
  },
  prepareHeader: prepareCaseTypeChange,
}));
