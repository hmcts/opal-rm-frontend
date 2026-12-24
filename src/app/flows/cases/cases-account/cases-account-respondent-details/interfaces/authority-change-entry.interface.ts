import type { ICasesCentralAuthorityFormData } from '../../../components/cases-central-authority-form/interfaces/cases-central-authority-form-data.interface';
import type { RespondentAccountHeaderSummary } from '../../../../services/opal-maintenance-service/interfaces/opal-maintenance-respondent-account.interface';

export interface AuthorityChangeEntry {
  key: number;
  header: RespondentAccountHeaderSummary;
  etag: string;
  form: ICasesCentralAuthorityFormData;
  items: { name: string; value: number; active?: boolean }[];
  eligible: ReadonlySet<number>;
}
