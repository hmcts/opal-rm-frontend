export interface MajorCreditorAccountHeaderSummary {
  creditorAccountId: number;
  majorCreditorId: number;
  businessUnitId: number;
  accountNumber: string;
  organisationName: string;
  awaitingPayout: number;
}

export interface MajorCreditorAccountAtAGlance {
  creditorAccountId: number;
  organisationName: string;
  address?: {
    lines?: readonly string[] | null;
    postcode?: string | null;
    country?: string | null;
  } | null;
  paymentMethod?: string | null;
}
