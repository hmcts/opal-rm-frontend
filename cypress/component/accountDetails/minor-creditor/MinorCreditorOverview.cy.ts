import { pressDashboardEnter } from '../../../support/utils/press-dashboard-enter';
import {
  approvedPath,
  detailsPath,
  publishedMinorCreditors,
  setupMinorCreditorOverview,
} from './minor-creditor-overview.setup';
import {
  MINOR_CREDITOR_ACCOUNT_AT_A_GLANCE_MOCK as summary,
  MINOR_CREDITOR_ACCOUNT_HEADER_MOCK as header,
} from 'src/app/flows/cases/services/opal-maintenance-service/mocks/opal-maintenance-minor-creditor-account.mock';

const tags = () => ['@JIRA-STORY:PO-11751', '@JIRA-EPIC:PO-6507', '@JIRA-LABEL:release-1c-rm-account-details'];
const root = '/opal-maintenance-service/minor-creditor-accounts';
const route = () => cy.get('@minorCreditorRouter').its('url');

function interceptReads(
  accountHeader = header,
  accountSummary = summary,
  versions = { header: '"v1"', summary: '"v1"' },
) {
  const path = root + '/' + accountHeader.creditorAccountId;
  cy.intercept(
    { method: 'GET', pathname: path + '/header-summary' },
    {
      body: accountHeader,
      headers: { ETag: versions.header },
    },
  ).as('header');
  cy.intercept(
    { method: 'GET', pathname: path + '/at-a-glance' },
    {
      body: accountSummary,
      headers: { ETag: versions.summary },
    },
  ).as('summary');
}

function interceptApproved() {
  cy.intercept(
    { pathname: '/opal-maintenance-service/draft-casefiles', query: { casefile_status: 'PUBLISHED' } },
    { count: 1, summaries: [publishedMinorCreditors] },
  );
  cy.intercept(
    { pathname: '/opal-maintenance-service/draft-casefiles', query: { casefile_status: 'REJECTED' } },
    { count: 0 },
  );
}

describe('Minor Creditor account overview', () => {
  it(
    'AC1, AC2, AC4. opens the selected published creditor and follows the returned Respondent',
    { tags: tags() },
    () => {
      interceptApproved();
      interceptReads();
      let releaseSummary!: () => void;
      const heldSummary = new Cypress.Promise<void>((resolve) => {
        releaseSummary = resolve;
      });
      cy.intercept({ method: 'GET', pathname: root + '/11751/at-a-glance' }, (request) =>
        heldSummary.then(() => request.reply({ body: summary, headers: { ETag: '"v1"' } })),
      ).as('heldSummary');
      cy.intercept('/opal-maintenance-service/respondent-accounts/**', cy.spy().as('respondentReads'));
      setupMinorCreditorOverview(approvedPath);
      cy.contains('a', 'MC0011752').should('have.attr', 'href', '/cases/account/minor-creditor/11752/details');
      cy.contains('li', 'MC0011753').find('a').should('not.exist');
      cy.contains('a', header.accountNumber).click();
      route().should('eq', detailsPath);
      cy.wait('@header').its('request.query').should('deep.equal', {});
      cy.contains('p', 'Loading account details').should('be.visible');
      cy.get('#minor-creditor-account-loading').should('contain.text', 'Loading account details');
      cy.get('#minor-creditor-account-tabs').should('not.exist');
      cy.then(() => releaseSummary());
      cy.wait('@heldSummary').its('request.query').should('deep.equal', {});
      cy.contains('h1', 'Synthetic EXAMPLE');
      cy.contains('Awaiting payout');
      cy.contains('£360.00');
      cy.contains('Poland');
      cy.contains('BACS payments', { matchCase: false });
      cy.contains('a', 'RM0011999').should('have.attr', 'href', '/cases/account/respondent/11999/details');
      cy.contains('a', 'RM0011999').next().should('have.text', 'Synthetic RESPONDENT');
      cy.contains('Respondent name').should('not.exist');
      cy.get('@respondentReads').should('not.have.been.called');
      cy.contains('RESTRICTED').should('not.exist');
      cy.contains('Add payment hold').should('not.exist');
    },
  );

  it('AC1, AC2, AC4, AC5. shows a second creditor with a sparse summary and zero payout', { tags: tags() }, () => {
    const organisation = { kind: 'organisation' as const, name: { organisationName: 'Synthetic Limited' } };
    interceptApproved();
    interceptReads(
      { ...header, ...organisation, creditorAccountId: 11752, accountNumber: 'MC0011752', awaitingPayout: 0 },
      { creditorAccountId: 11752, creditor: organisation, respondent: null, paymentMethod: 'Cheque payments' },
    );
    cy.viewport(1024, 900);
    setupMinorCreditorOverview(approvedPath);
    cy.contains('a', 'MC0011752').click();
    route().should('eq', '/cases/account/minor-creditor/11752/details');
    cy.wait(['@header', '@summary']);
    cy.contains('h1', 'Synthetic Limited');
    cy.contains('£0.00');
    cy.contains('No data');
    cy.contains('Cheque payments', { matchCase: false });
    cy.get('#minor-creditor-linked-respondent-heading').should('not.exist');
    cy.injectAxe({ axeCorePath: 'node_modules/axe-core/axe.min.js' });
    cy.checkA11y();
    cy.screenshot('minor-creditor-overview');
    cy.viewport(320, 800);
    cy.document().its('documentElement.scrollWidth').should('be.lte', 320);
    cy.screenshot('minor-creditor-overview-reflow');
  });

  it('AC1. keeps disabled Approved creditor numbers as text', { tags: tags() }, () => {
    interceptApproved();
    setupMinorCreditorOverview(approvedPath, false);
    cy.contains('li', header.accountNumber).find('a').should('not.exist');
  });

  it('AC1. blocks disabled direct entry', { tags: tags() }, () => {
    setupMinorCreditorOverview(detailsPath, false);
    route().should('eq', '/access-denied');
  });

  it('AC1, AC3. keeps Approved creditor numbers as text without Search and View Accounts', { tags: tags() }, () => {
    interceptApproved();
    setupMinorCreditorOverview(approvedPath, true, 44, false);
    cy.contains('li', header.accountNumber).find('a').should('not.exist');
  });

  it('AC3, AC6. opens Add account note and returns to the originating creditor', { tags: tags() }, () => {
    interceptReads();
    setupMinorCreditorOverview();
    cy.get('#minor-creditor-account-add-note').click();
    route().should('eq', '/cases/account/minor-creditor/11751/note/add');
    cy.contains('h1', 'Add account note');
    cy.contains('a', 'Cancel').click();
    route().should('eq', detailsPath);
    cy.contains('h2', 'Respondent');
  });

  it('AC3. denies the note action for a user with permission only elsewhere', { tags: tags() }, () => {
    interceptReads();
    setupMinorCreditorOverview(detailsPath + '#creditor', true, 45);
    cy.get('#minor-creditor-account-add-note').click();
    cy.contains('h1', 'You do not have permission');
    cy.contains('a', 'Go back').click();
    route().should('eq', detailsPath + '#creditor');
  });

  it('AC3. hides the note action when the user has no maintenance permission', { tags: tags() }, () => {
    interceptReads();
    setupMinorCreditorOverview(detailsPath, true, null);
    cy.contains('h2', 'Respondent');
    cy.get('#minor-creditor-account-add-note').should('not.exist');
  });

  it('AC4. retries only the failed summary', { tags: tags() }, () => {
    interceptReads();
    cy.intercept({ pathname: root + '/11751/at-a-glance', times: 1 }, { body: {} }).as('invalidSummary');
    setupMinorCreditorOverview();
    cy.wait(['@header', '@invalidSummary']);
    cy.contains('h1', 'Synthetic EXAMPLE');
    cy.get('#minor-creditor-account-retry-summary').click();
    cy.wait('@summary');
    cy.contains('h2', 'Respondent');
    cy.get('@header.all').should('have.length', 1);
  });

  it(
    'AC7–AC9. preserves the warning across tabs and confirms fresh reads with keyboard Refresh',
    { tags: tags() },
    () => {
      interceptReads(header, summary, { header: '"v1"', summary: '"v2"' });
      setupMinorCreditorOverview();
      cy.wait(['@header', '@summary']);
      cy.contains('Some information on this page may be out of date.');
      cy.contains('a', /^Creditor$/).click();
      route().should('eq', detailsPath + '#creditor');
      cy.get('#minor-creditor-account-header').should('be.visible');
      cy.get('#minor-creditor-account-refresh').should('have.attr', 'aria-disabled', 'true');
      cy.contains('a', 'At a glance').click();
      interceptReads(
        { ...header, awaitingPayout: 125.5 },
        { ...summary, paymentMethod: 'Cheque' },
        { header: '"v3"', summary: '"v3"' },
      );
      cy.get('#minor-creditor-account-heading').focus();
      cy.press(Cypress.Keyboard.Keys.TAB);
      cy.focused().should('have.id', 'minor-creditor-account-add-note');
      cy.press(Cypress.Keyboard.Keys.TAB);
      cy.focused().should('have.id', 'minor-creditor-account-refresh');
      pressDashboardEnter();
      cy.wait(['@header', '@summary']);
      cy.contains('Information is up to date');
      cy.get('#minor-creditor-account-payout').should('contain.text', '£125.50');
      cy.get('#minor-creditor-payment-method').should('contain.text', 'Cheque');
      cy.get('#minor-creditor-account-freshness-confirmation button').click();
      cy.get('#minor-creditor-account-freshness-warning').should('not.exist');
      cy.get('#minor-creditor-account-freshness-confirmation').should('not.exist');
    },
  );
});
