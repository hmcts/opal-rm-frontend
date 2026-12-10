export interface ApplicantAccountName {
  title?: string | null;
  forenames?: string | null;
  surname?: string | null;
  organisationName?: string | null;
}

export interface ApplicantAccountHeaderSummary {
  applicantAccountId: number;
  applicantAccountPartyId: number;
  respondentAccountId: number;
  partyId: number;
  businessUnitId: number;
  accountNumber: string;
  kind: 'individual' | 'organisation';
  name: ApplicantAccountName;
  isCreditor: boolean;
  awaitingPayout?: number | null;
}

export interface ApplicantAccountAtAGlance {
  applicantAccountId: number;
  respondentAccountId: number;
  applicant: {
    kind: 'individual' | 'organisation';
    name: ApplicantAccountName;
    dateOfBirth?: string | null;
    age?: number | null;
    restricted?: boolean | null;
    address?: {
      lines?: readonly string[] | null;
      postcode?: string | null;
      country?: string | null;
    } | null;
  };
  respondent: {
    restricted?: boolean | null;
    accountNumber: string;
    name: ApplicantAccountName;
  };
}

export interface ApplicantAccountRead<T> {
  body: T;
  etag: string | null;
}
