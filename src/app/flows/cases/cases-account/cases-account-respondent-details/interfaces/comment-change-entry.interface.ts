import type { RespondentAccountHeaderSummary } from '../../../../services/opal-maintenance-service/interfaces/opal-maintenance-respondent-account.interface';

export interface CommentChangeEntry {
  key: number;
  header: RespondentAccountHeaderSummary;
  original: string;
  etag: string;
}
