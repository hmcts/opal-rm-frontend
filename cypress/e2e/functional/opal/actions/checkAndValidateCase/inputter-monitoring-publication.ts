import { decodeDraftCasefileDetail } from 'src/app/flows/cases/services/opal-maintenance-service/utils/opal-maintenance-draft-casefile-detail';
import { CasesDraftSelectors as S } from '../../../../../shared/selectors/cases-draft.selectors';
import type { IDraftCasefileSnapshot } from './interfaces/draft-casefile-snapshot.interface';

export type RespondentAccountDisplay = 'link' | 'plain text';

/** Checks generated wire accounts and their exact Approved dashboard projection.
 * @param snapshot Independent authenticated persisted GET, never a manufactured publication result.
 * @param expected Expected Respondent presentation or exclusion of pending publication.
 * @param canViewCreditorAccounts Whether the actor has Search and View Accounts.
 */
export function assertMonitoringAccounts(
  snapshot: IDraftCasefileSnapshot,
  expected: RespondentAccountDisplay | 'pending',
  canViewCreditorAccounts = false,
): void {
  const pending = expected === 'pending';
  const { draft } = decodeDraftCasefileDetail(snapshot.draft, snapshot.etag, snapshot.draft.draft_casefile_id);
  expect(draft.casefile_status).to.equal(pending ? 'PUBLISHING_PENDING' : 'PUBLISHED');
  const saved = draft.casefile_snapshot;
  const creditors = [...saved.minor_creditor_accounts].sort(
    (left, right) => left.creditor_sequence - right.creditor_sequence,
  );
  expect(
    creditors.map((account) => account.creditor_sequence),
    'both real minor creditor sequences',
  ).to.deep.equal([1, 2]);
  const accounts = [saved.respondent_account, saved.applicant_account, ...creditors];
  for (const account of accounts) {
    if (pending) {
      expect(account.account_id, 'pending ID').to.equal(null);
      expect(account.account_number, 'pending number').to.equal(null);
    } else {
      expect(Number.isSafeInteger(account.account_id) && Number(account.account_id) > 0, 'generated ID').to.equal(true);
      expect(account.account_number, 'real generated number').to.be.a('string').and.match(/\S/);
    }
  }
  const row = S.row(draft.draft_casefile_id);
  if (pending) {
    cy.get(row).should('not.exist');
    return;
  }
  cy.get(row).should('be.visible');
  for (const [column, account] of [
    ['respondentAccount', saved.respondent_account],
    ['applicantAccount', saved.applicant_account],
  ] as const) {
    cy.get(row)
      .find(S.column(column))
      .should((cell) => expect(cell.text().trim()).to.equal(account.account_number));
  }
  cy.get(row)
    .find(S.column('minorCreditorAccounts'))
    .find('li')
    .should((items) => {
      expect(
        [...items].map((item) => item.textContent?.trim()),
        'all saved creditors in sequence',
      ).to.deep.equal(creditors.map((account) => account.account_number));
    });
  for (const [column, type, account, link] of [
    ['respondentAccount', 'respondent', saved.respondent_account, expected === 'link'],
    ['applicantAccount', 'applicant', saved.applicant_account, expected === 'link' && canViewCreditorAccounts],
  ] as const) {
    const links = cy.get(row).find(S.column(column)).find('a');
    if (link) {
      links
        .should('have.length', 1)
        .and('have.attr', 'href', '/cases/account/' + type + '/' + account.account_id + '/details');
    } else {
      links.should('not.exist');
    }
    cy.get(row).find(S.column(column)).find('button, input').should('not.exist');
  }
  const minorCell = () => cy.get(row).find(S.column('minorCreditorAccounts'));
  minorCell().find('button, input').should('not.exist');
  if (expected === 'link' && canViewCreditorAccounts) {
    minorCell().find('a').should('have.length', creditors.length);
    creditors.forEach((creditor, index) => {
      minorCell()
        .find('li')
        .eq(index)
        .find('a')
        .should('have.length', 1)
        .and('have.attr', 'href', '/cases/account/minor-creditor/' + creditor.account_id + '/details');
    });
  } else {
    minorCell().find('a').should('not.exist');
  }
}
