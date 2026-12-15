import { Validators } from '@angular/forms';
import type { IAbstractFormArrayControlValidation } from '@hmcts/opal-frontend-common/components/abstract/interfaces';
import { casesRespondentDetailsTrimRequiredValidator } from '../validators/cases-respondent-details-trim-required.validator';
import { CASES_RESPONDENT_DETAILS_FIELD_NAMES } from './cases-respondent-details-field-names.constant';

export const CASES_RESPONDENT_DETAILS_ALIAS: IAbstractFormArrayControlValidation[] = [
  {
    controlName: CASES_RESPONDENT_DETAILS_FIELD_NAMES.aliasFirstNames,
    validators: [casesRespondentDetailsTrimRequiredValidator, Validators.maxLength(40)],
  },
  {
    controlName: CASES_RESPONDENT_DETAILS_FIELD_NAMES.aliasLastName,
    validators: [casesRespondentDetailsTrimRequiredValidator, Validators.maxLength(40)],
  },
];
