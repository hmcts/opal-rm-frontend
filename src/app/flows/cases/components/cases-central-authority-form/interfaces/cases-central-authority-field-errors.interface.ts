import type {
  IAbstractFormBaseFieldError,
  IAbstractFormBaseFieldErrors,
} from '@hmcts/opal-frontend-common/components/abstract/abstract-form-base/interfaces';
import { CASES_CENTRAL_AUTHORITY_FIELD_NAMES as FIELD_NAMES } from '../constants/cases-central-authority-field-names.constant';

export interface ICasesCentralAuthorityFieldErrors extends IAbstractFormBaseFieldErrors {
  [FIELD_NAMES.remoReference]: IAbstractFormBaseFieldError;
  [FIELD_NAMES.centralAuthorityReference]: IAbstractFormBaseFieldError;
  [FIELD_NAMES.majorCreditorId]: IAbstractFormBaseFieldError;
}
