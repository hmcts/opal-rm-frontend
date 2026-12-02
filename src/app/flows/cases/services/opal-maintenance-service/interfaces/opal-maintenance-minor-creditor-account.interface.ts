export interface MinorCreditorAccountName {
  title?: string | null;
  forenames?: string | null;
  surname?: string | null;
  organisationName?: string | null;
}

interface MinorCreditorParty {
  kind: 'individual' | 'organisation';
  name: MinorCreditorAccountName;
}

export interface MinorCreditorAccountHeaderSummary extends MinorCreditorParty {
  creditorAccountId: number;
  businessUnitId: number;
  accountNumber: string;
  awaitingPayout: number;
}

export interface MinorCreditorAccountAtAGlance {
  creditorAccountId: number;
  creditor: MinorCreditorParty & {
    address?: {
      lines?: readonly string[] | null;
      postcode?: string | null;
      country?: string | null;
    } | null;
  };
  respondent?: (MinorCreditorParty & { respondentAccountId: number; accountNumber: string }) | null;
  paymentMethod?: string | null;
}
