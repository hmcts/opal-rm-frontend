import type { OpalMaintenanceCaseType } from '../types/opal-maintenance-case-type.type';

export interface RespondentAccountName {
  title?: string | null;
  forenames?: string | null;
  surname: string;
}

interface RespondentAccountAddress {
  lines: string[];
  countryId?: number;
  postcode?: string | null;
  country?: string | null;
}

interface RespondentAccountIdentity {
  respondentAccountId: number;
  version: string;
  enforcementStatus: null;
}

export interface RespondentAccountHeaderSummary extends RespondentAccountIdentity {
  respondentAccountPartyId: number;
  partyId: number;
  businessUnitId: number;
  accountNumber: string;
  accountType: 'Respondent';
  name: RespondentAccountName;
  caseType: OpalMaintenanceCaseType | null;
  arrears: number;
  balance: number;
  arrearsUpdatedDate?: string | null;
  accountStatus: { code: 'L'; display: 'Live' } | { code: 'C'; display: 'Completed' };
  hasOutstandingCaseHearing: false;
}

type RespondentAccountApplicant = {
  accountId: number;
  accountNumber?: string | null;
} & (
  | { kind: 'individual'; name: RespondentAccountName; restricted?: boolean | null }
  | { kind: 'organisation'; organisationName: string }
);

export interface RespondentAccountAtAGlance extends RespondentAccountIdentity {
  respondent: {
    name: RespondentAccountName;
    dateOfBirth?: string | null;
    age?: number;
    address?: RespondentAccountAddress | null;
    mainEmail?: string | null;
    restricted?: boolean | null;
  };
  applicant?: RespondentAccountApplicant | null;
  comment?: string | null;
  authorityReference?: string | null;
}

export interface RespondentAccountParty {
  respondentAccountId: number;
  respondentAccountPartyId: number;
  partyId: number;
  version: string;
  name: RespondentAccountName & { forenames: string };
  dateOfBirth?: string | null;
  age?: number;
  nationalInsuranceNumber?: string | null;
  otherPersonalInformation?: string | null;
  aliases?: { aliasId: number; sequence: number; forenames?: string | null; surname: string }[] | null;
  mainEmail?: string | null;
  otherEmail?: string | null;
  mainTelephone?: string | null;
  otherTelephone?: string | null;
  address?: RespondentAccountAddress | null;
  thirdParty?: {
    name: string;
    relationship?: string | null;
    reference?: string | null;
    address?: RespondentAccountAddress | null;
  } | null;
  employment?: {
    name: string;
    reference?: string | null;
    email?: string | null;
    telephone?: string | null;
    address?: RespondentAccountAddress | null;
  } | null;
  restricted: boolean;
  restrictionReason?: string | null;
}

export interface RespondentAccountRead<T> {
  body: T;
  etag: string | null;
}
