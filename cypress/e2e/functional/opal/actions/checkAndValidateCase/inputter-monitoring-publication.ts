import { decodeDraftCasefileDetail } from 'src/app/flows/cases/services/opal-maintenance-service/utils/opal-maintenance-draft-casefile-detail';
import { CasesDraftSelectors as S } from '../../../../../shared/selectors/cases-draft.selectors';
import type { IDraftCasefileSnapshot } from './interfaces/draft-casefile-snapshot.interface';

/** Checks generated wire accounts and their exact Approved dashboard projection.
 * @param snapshot Independent authenticated persisted GET, never a manufactured publication result.
 * @param pending Whether the persisted pending state is required.
 */
export function assertMonitoringAccounts(snapshot: IDraftCasefileSnapshot, pending: boolean): void {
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
  assertAccountLink(
    row + ' ' + S.column('respondentAccount'),
    S.respondentAccountLinksEnabledAttribute,
    '/cases/account/respondent/' + saved.respondent_account.account_id + '/details',
  );
  assertAccountLink(
    row + ' ' + S.column('applicantAccount'),
    S.creditorAccountLinksEnabledAttribute,
    '/cases/account/applicant/' + saved.applicant_account.account_id + '/details',
  );
  const minorCreditorColumn = row + ' ' + S.column('minorCreditorAccounts');
  cy.get(S.scrollRegion)
    .invoke('attr', S.creditorAccountLinksEnabledAttribute)
    .then((enabled) => {
      const links = cy.get(minorCreditorColumn).find('a');
      if (enabled === 'true') {
        links.should('have.length', creditors.length);
      } else {
        links.should('not.exist');
      }
      cy.get(minorCreditorColumn).find('button, input').should('not.exist');
    });
  creditors.forEach((creditor, index) => {
    assertAccountLink(
      minorCreditorColumn + ' li',
      S.creditorAccountLinksEnabledAttribute,
      '/cases/account/minor-creditor/' + creditor.account_id + '/details',
      index,
    );
  });
}

/** Checks the rendered control against the dashboard's account link policy.
 * @param cellSelector Selector for the account cell or list entries.
 * @param enabledAttribute Table attribute reporting whether these account links are enabled.
 * @param expectedHref Details route for the independently persisted account ID.
 * @param index Position of the creditor in the persisted sequence, for list entries.
 */
function assertAccountLink(cellSelector: string, enabledAttribute: string, expectedHref: string, index?: number): void {
  cy.get(S.scrollRegion)
    .should(($region) => {
      expect($region.attr(enabledAttribute), enabledAttribute).to.be.oneOf(['true', 'false']);
    })
    .then(($region) => {
      const cell = () => (index === undefined ? cy.get(cellSelector) : cy.get(cellSelector).eq(index));
      if ($region.attr(enabledAttribute) === 'true') {
        cell().find('a').should('have.length', 1).and('have.attr', 'href', expectedHref);
      } else {
        cell().find('a').should('not.exist');
      }
      cell().find('button, input').should('not.exist');
    });
}
