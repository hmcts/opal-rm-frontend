import type {
  MajorCreditorAccountAtAGlance,
  MajorCreditorAccountHeaderSummary,
} from '../../../../services/opal-maintenance-service/interfaces/opal-maintenance-major-creditor-account.interface';
import type { ResolvedAccountDetails } from '../../services/account-details-read.service';

export type ResolvedMajorCreditorAccount = ResolvedAccountDetails<
  MajorCreditorAccountHeaderSummary,
  MajorCreditorAccountAtAGlance
>;
