import type { AccountDetailsSummaryRow } from '../../interfaces/account-details-summary-row.interface';

export interface ApplicantAccountCard {
  section: string;
  title: string;
  rows: readonly AccountDetailsSummaryRow[];
  canChange: boolean;
  message?: string;
}
