import { Validators } from '@angular/forms';
import type { IAbstractFormArrayControlValidation } from '@hmcts/opal-frontend-common/components/abstract/interfaces';
import { casesApplicantIndividualTrimRequiredValidator } from '../validators/cases-applicant-individual-trim-required.validator';
import { CASES_APPLICANT_INDIVIDUAL_FIELD_NAMES as FIELD_NAMES } from './cases-applicant-individual-field-names.constant';

export const CASES_APPLICANT_INDIVIDUAL_ALIAS: IAbstractFormArrayControlValidation[] = [
  {
    controlName: FIELD_NAMES.aliasFirstNames,
    validators: [casesApplicantIndividualTrimRequiredValidator, Validators.maxLength(40)],
  },
  {
    controlName: FIELD_NAMES.aliasLastName,
    validators: [casesApplicantIndividualTrimRequiredValidator, Validators.maxLength(40)],
  },
];
