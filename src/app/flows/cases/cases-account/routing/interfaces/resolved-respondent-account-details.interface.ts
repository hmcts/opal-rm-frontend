import type {
  RespondentAccountAtAGlance,
  RespondentAccountHeaderSummary,
  RespondentAccountRead,
} from '../../../../services/opal-maintenance-service/interfaces/opal-maintenance-respondent-account.interface';
import type { ApprovedOrigin } from './approved-origin.interface';
import type { ResolvedRespondentRead } from '../types/resolved-respondent-read.type';

export interface ResolvedRespondentAccountDetails {
  accountId: number;
  header: RespondentAccountRead<RespondentAccountHeaderSummary>;
  summary?: ResolvedRespondentRead<RespondentAccountAtAGlance>;
  approvedOrigin: ApprovedOrigin | null;
}
