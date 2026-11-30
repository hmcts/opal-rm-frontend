export interface ApplicantAccountContext {
  applicantAccountId: number;
  respondentAccountId: number | null;
}

export function applicantRouteId(value: string | null): number | null {
  if (value === null || !/^[1-9]\d*$/.test(value)) return null;
  const id = Number(value);
  return Number.isSafeInteger(id) ? id : null;
}

export function applicantAccountPath(applicantAccountId: number, respondentAccountId: number | null) {
  return respondentAccountId === null ? [applicantAccountId] : [applicantAccountId, 'respondent', respondentAccountId];
}
