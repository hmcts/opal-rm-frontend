import type { ResolvedAccountDetails } from '../../services/account-details-read.service';
import type {
  ApplicantAccountHeaderSummary,
  ApplicantAccountAtAGlance,
} from '../../../../services/opal-maintenance-service/interfaces/opal-maintenance-applicant-account.interface';

export type ResolvedApplicantAccount = ResolvedAccountDetails<ApplicantAccountHeaderSummary, ApplicantAccountAtAGlance>;
