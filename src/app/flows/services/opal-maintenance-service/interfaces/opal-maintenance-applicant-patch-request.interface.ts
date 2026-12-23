import type { ApplicantAccountDetails } from './opal-maintenance-applicant-details.interface';
import type { ApplicantAccountIdentity } from './opal-maintenance-applicant-identity.interface';
/** Mock-backed PATCH encoding; null/omission and nested schema await provider confirmation. */
export interface ApplicantAccountPatchRequest {
  applicantDetails: Omit<ApplicantAccountDetails, keyof ApplicantAccountIdentity | 'kind' | 'age' | 'aliases'> & {
    aliases?: { aliasId?: number; sequence: number; forenames: string | null; surname: string }[];
  };
}
