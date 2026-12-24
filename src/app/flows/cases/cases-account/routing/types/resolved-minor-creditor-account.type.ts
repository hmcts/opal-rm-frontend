import type { ResolvedAccountDetails } from '../../services/account-details-read.service';
import type {
  MinorCreditorAccountHeaderSummary,
  MinorCreditorAccountAtAGlance,
} from '../../../../services/opal-maintenance-service/interfaces/opal-maintenance-minor-creditor-account.interface';

export type ResolvedMinorCreditorAccount = ResolvedAccountDetails<
  MinorCreditorAccountHeaderSummary,
  MinorCreditorAccountAtAGlance
>;
