export type MinorCreditorParty =
  | {
      kind: 'individual';
      name: { title?: string | null; forenames?: string | null; surname: string };
    }
  | {
      kind: 'organisation';
      name: { organisationName: string };
    };

export type MinorCreditorAccountHeaderSummary = MinorCreditorParty & {
  creditorAccountId: number;
  partyId?: number | null;
  businessUnitId: number;
  accountNumber: string;
  awaitingPayout: number;
};

export interface MinorCreditorAccountAtAGlance {
  creditorAccountId: number;
  creditor: MinorCreditorParty & {
    address?: {
      lines?: readonly string[] | null;
      postcode?: string | null;
      country?: string | null;
    } | null;
  };
  respondent?:
    (MinorCreditorParty & { respondentAccountId: number; accountNumber: string; restricted?: boolean | null }) | null;
  paymentMethod?: string | null;
}
