import type { IAlphagovAccessibleAutocompleteItem } from '@hmcts/opal-frontend-common/components/alphagov/alphagov-accessible-autocomplete/interfaces';
import type { IGovUkSelectOptions } from '@hmcts/opal-frontend-common/components/govuk/govuk-select/interfaces';
import type { ApplicantAccountHeaderSummary } from '../../../../services/opal-maintenance-service/interfaces/opal-maintenance-applicant-account.interface';
import type { ApplicantAccountDetails } from '../../../../services/opal-maintenance-service/interfaces/opal-maintenance-applicant-details.interface';
import type { AccountDetailsRead } from '../../../../services/opal-maintenance-service/interfaces/opal-maintenance-account-read.interface';
import type { CasesApplicantFormContext } from '../../../types/cases-applicant-form-context.type';
import type { ICasesApplicantIndividualFormData } from '../../../components/cases-applicant-individual-form/interfaces/cases-applicant-individual-form-data.interface';
import type { ICasesApplicantOrganisationFormData } from '../../../components/cases-applicant-organisation-form/interfaces/cases-applicant-organisation-form-data.interface';
export type ApplicantAccountChangeEntry = {
  key: number;
  header: ApplicantAccountHeaderSummary;
  details: AccountDetailsRead<ApplicantAccountDetails>;
  context: Extract<CasesApplicantFormContext, { kind: 'account' }>;
  countries: IAlphagovAccessibleAutocompleteItem[];
  countryOptions: IGovUkSelectOptions[];
} & (
  | { kind: 'individual'; form: ICasesApplicantIndividualFormData }
  | { kind: 'organisation'; form: ICasesApplicantOrganisationFormData }
);
