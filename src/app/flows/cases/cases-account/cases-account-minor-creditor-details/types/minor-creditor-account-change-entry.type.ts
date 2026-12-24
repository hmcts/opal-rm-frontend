import type { MinorCreditorAccountHeaderSummary } from '../../../../services/opal-maintenance-service/interfaces/opal-maintenance-minor-creditor-account.interface';
import type { ICasesMinorCreditorFormData } from '../../../components/cases-minor-creditor-details-form/interfaces/cases-minor-creditor-form-data.interface';
import type { CasesMinorCreditorAccountContext } from '../../../components/cases-minor-creditor-details-form/interfaces/cases-minor-creditor-account-context.interface';

export interface MinorCreditorAccountChangeEntry {
  key: number;
  header: MinorCreditorAccountHeaderSummary;
  partyId: number;
  etag: string;
  form: ICasesMinorCreditorFormData;
  context: CasesMinorCreditorAccountContext;
  countries: { name: string; value: number }[];
}
