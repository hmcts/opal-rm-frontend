export interface RespondentAccountAuthority {
  respondentAccountId: number;
  authority: {
    remoReference?: string | null;
    centralAuthorityReference?: string | null;
  } & (
    | { centralAuthorityId: number; centralAuthorityName: string }
    | { centralAuthorityId: null; centralAuthorityName?: never }
  );
}
