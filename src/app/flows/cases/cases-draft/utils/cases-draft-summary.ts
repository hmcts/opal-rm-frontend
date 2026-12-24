import type { IOpalMaintenanceDraftCasefileSummary } from '../../../services/opal-maintenance-service/interfaces/opal-maintenance-draft-casefile-summary.interface';
import type { ICasesDraftRow } from '../interfaces/cases-draft-row.interface';
import { getCasesDraftTabMetadata } from './cases-draft-tab-metadata';
import type { CasesDraftDashboardMode } from '../types/cases-draft-dashboard-mode.type';
import type { CasesDraftTab } from '../types/cases-draft-tab.type';

function populated(value: string | null | undefined): string | null {
  return typeof value === 'string' && value.trim() ? value : null;
}

function accountId(value: number | null | undefined): number | null {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0 ? value : null;
}

export function mapCasesDraftRows(
  summaries: readonly IOpalMaintenanceDraftCasefileSummary[],
  tab: CasesDraftTab,
  mode: CasesDraftDashboardMode = 'inputter',
): ICasesDraftRow[] {
  const statuses = new Set(getCasesDraftTabMetadata(tab, mode).statuses.split(','));
  return summaries
    .filter(({ casefile_status }) => statuses.has(casefile_status))
    .map((summary) => {
      const snapshot = summary.casefile_snapshot;
      return {
        id: summary.draft_casefile_id,
        respondent: populated(snapshot.respondent_account?.respondent_name),
        applicant: populated(snapshot.applicant_account?.applicant_name),
        submittedByName: populated(summary.submitted_by_name),
        caseType: summary.casefile_type,
        created: summary.created_date,
        statusDate: summary.casefile_status_date,
        approved: summary.validated_date ?? null,
        respondentAccount: populated(snapshot.respondent_account?.account_number),
        respondentAccountId: accountId(snapshot.respondent_account?.account_id),
        applicantAccountId: accountId(snapshot.applicant_account?.account_id),
        applicantAccount: populated(snapshot.applicant_account?.account_number),
        minorCreditorAccounts: (snapshot.minor_creditor_accounts ?? []).flatMap(({ account_id, account_number }) => {
          const accountNumber = populated(account_number);
          return accountNumber === null ? [] : [{ accountId: accountId(account_id), accountNumber }];
        }),
      };
    });
}
