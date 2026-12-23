export interface AuthorityPatchRequest {
  authority: {
    central_authority_id: string | null;
    remo_reference: string | null;
    ca_reference: string | null;
  };
}
