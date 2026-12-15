import type { IAlphagovAccessibleAutocompleteItem } from '@hmcts/opal-frontend-common/components/alphagov/alphagov-accessible-autocomplete/interfaces';
import type { IGovUkSelectOptions } from '@hmcts/opal-frontend-common/components/govuk/govuk-select/interfaces';
import type { ICasesCreateCasefileRespondentDetailsFormData } from '../../../cases-create-casefile/cases-create-casefile-respondent-details/interfaces/cases-create-casefile-respondent-details-form-data.interface';
import type { CasesRespondentFormContext } from '../../../cases-create-casefile/cases-create-casefile-respondent-details/types/cases-respondent-form-context.type';
import type {
  RespondentAccountHeaderSummary,
  RespondentAccountParty,
  RespondentAccountRead,
} from '../../../services/opal-maintenance-service/interfaces/opal-maintenance-respondent-account.interface';

export interface RespondentAccountChangeEntry {
  key: number;
  header: RespondentAccountHeaderSummary;
  party: RespondentAccountRead<RespondentAccountParty>;
  form: ICasesCreateCasefileRespondentDetailsFormData;
  context: CasesRespondentFormContext;
  countries: IAlphagovAccessibleAutocompleteItem[];
  countryOptions: IGovUkSelectOptions[];
}
