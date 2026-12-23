import type { IAlphagovAccessibleAutocompleteItem } from '@hmcts/opal-frontend-common/components/alphagov/alphagov-accessible-autocomplete/interfaces';
import type { IGovUkSelectOptions } from '@hmcts/opal-frontend-common/components/govuk/govuk-select/interfaces';
import type { ICasesRespondentDetailsFormData } from '../../../components/cases-respondent-details-form/interfaces/cases-respondent-details-form-data.interface';
import type { CasesRespondentFormContext } from '../../../components/cases-respondent-details-form/types/cases-respondent-form-context.type';
import type {
  RespondentAccountHeaderSummary,
  RespondentAccountParty,
  RespondentAccountRead,
} from '../../../../services/opal-maintenance-service/interfaces/opal-maintenance-respondent-account.interface';

export interface RespondentAccountChangeEntry {
  key: number;
  header: RespondentAccountHeaderSummary;
  party: RespondentAccountRead<RespondentAccountParty>;
  form: ICasesRespondentDetailsFormData;
  context: CasesRespondentFormContext;
  countries: IAlphagovAccessibleAutocompleteItem[];
  countryOptions: IGovUkSelectOptions[];
}
