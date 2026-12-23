import type { RespondentAccountHeaderSummary } from '../../../../services/opal-maintenance-service/interfaces/opal-maintenance-respondent-account.interface';

export interface CaseTypeChangeEntry {
  key: number;
  header: RespondentAccountHeaderSummary;
  etag: string;
}
