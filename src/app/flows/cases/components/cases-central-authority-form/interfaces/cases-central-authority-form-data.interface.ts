import { CASES_CENTRAL_AUTHORITY_FIELD_NAMES as FIELD_NAMES } from '../constants/cases-central-authority-field-names.constant';

export interface ICasesCentralAuthorityFormData {
  [FIELD_NAMES.remoReference]: string | null;
  [FIELD_NAMES.centralAuthorityReference]: string | null;
  [FIELD_NAMES.majorCreditorId]: number | null;
}

export interface AuthorityEditData extends ICasesCentralAuthorityFormData {
  authorityCleared: boolean;
}
