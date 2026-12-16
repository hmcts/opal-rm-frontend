export type ApplicantPrefixedFields<Kind extends 'individual' | 'organisation', Fields> = {
  [Key in keyof Fields as Key extends string ? `create_casefile_applicant_${Kind}_${Key}` : never]: Fields[Key];
};
