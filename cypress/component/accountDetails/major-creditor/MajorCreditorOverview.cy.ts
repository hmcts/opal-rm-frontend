import { pressDashboardEnter } from '../../../support/utils/press-dashboard-enter';
import { detailsPath, setupMajorCreditorOverview } from './major-creditor-overview.setup';
import {
  MAJOR_CREDITOR_ACCOUNT_AT_A_GLANCE_MOCK as summary,
  MAJOR_CREDITOR_ACCOUNT_HEADER_MOCK as header,
} from 'src/app/flows/cases/services/opal-maintenance-service/mocks/opal-maintenance-major-creditor-account.mock';

const tags = () => ['@JIRA-STORY:PO-11753', '@JIRA-EPIC:PO-6507', '@JIRA-LABEL:release-1c-rm-account-details'];
const root = '/opal-maintenance-service/major-creditor-accounts';
const route = () => cy.get('@majorCreditorRouter').its('url');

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

describe('Major Creditor account overview', () => {
  it('AC1–AC5. opens a funded organisation from a direct URL', { tags: tags() }, () => {
    interceptReads();
    setupMajorCreditorOverview();
    route().should('eq', detailsPath);
    cy.wait('@header').its('request.query').should('deep.equal', {});
    cy.wait('@summary').its('request.query').should('deep.equal', {});
    cy.contains('h1', header.organisationName);
    cy.contains(header.accountNumber);
    cy.contains('£360.00');
    cy.contains('Poland');
    cy.contains('BACS payments', { matchCase: false });
    cy.contains('Add account note').should('not.exist');
    cy.contains('More actions').should('not.exist');
    cy.injectAxe({ axeCorePath: 'node_modules/axe-core/axe.min.js' });
    cy.checkA11y();
    cy.screenshot('major-creditor-overview');
    cy.viewport(320, 800);
    cy.document().its('documentElement.scrollWidth').should('be.lte', 320);
    cy.screenshot('major-creditor-overview-reflow');
  });

  it(
    'AC2. should display all five address lines in order, followed by the postcode and country',
    { tags: tags() },
    () => {
      interceptReads();
      setupMajorCreditorOverview();
      cy.wait('@summary');

      cy.contains('section[aria-labelledby="major-creditor-card-heading"] dt', /^Address$/)
        .next('dd')
        .children()
        .should(($lines) => {
          expect($lines.toArray().map((line) => line.textContent?.trim())).to.deep.equal([
            'Example House',
            'Floor 2',
            'Unit 3',
            '4 Example Road',
            'Example Town',
            '00-001',
            'Poland',
          ]);
        })
        .each(($line) => {
          cy.wrap($line).should('be.visible');
        });
    },
  );

  it('AC5. shows and announces loading while the direct-entry summary is pending', { tags: tags() }, () => {
    interceptReads();
    let releaseSummary!: () => void;
    const pendingSummary = new Cypress.Promise<void>((resolve) => {
      releaseSummary = resolve;
    });
    cy.intercept({ method: 'GET', pathname: root + '/11753/at-a-glance' }, (request) =>
      pendingSummary.then(() => request.reply({ body: summary, headers: { ETag: '"v1"' } })),
    ).as('pendingSummary');
    setupMajorCreditorOverview();
    cy.wait('@header');
    cy.contains('p', 'Loading account details').should('be.visible');
    cy.get('#major-creditor-account-loading [role="status"]').should('contain.text', 'Loading account details');
    cy.then(() => releaseSummary());
    cy.wait('@pendingSummary');
    cy.contains('h1', header.organisationName);
    cy.contains('p', 'Loading account details').should('not.exist');
  });

  it('AC2, AC4. renders a genuine zero and missing optional fields', { tags: tags() }, () => {
    interceptReads(
      { ...header, awaitingPayout: 0 },
      { creditorAccountId: 11753, organisationName: header.organisationName },
    );
    setupMajorCreditorOverview();
    cy.contains('£0.00');
    cy.contains('h2', 'Major creditor').parent().contains('No data');
    cy.contains('h2', 'Payout status').parent().contains('No data');
  });
  it('AC1. blocks disabled direct entry', { tags: tags() }, () => {
    setupMajorCreditorOverview(detailsPath, false);
    route().should('eq', '/access-denied');
  });

  it('AC1. blocks direct entry for an unresolved release flag', { tags: tags() }, () => {
    setupMajorCreditorOverview(detailsPath, 'unresolved');
    route().should('eq', '/access-denied');
  });
  it('AC4. retries only the failed summary', { tags: tags() }, () => {
    interceptReads();
    cy.intercept({ pathname: root + '/11753/at-a-glance', times: 1 }, { body: {} }).as('invalidSummary');
    setupMajorCreditorOverview();
    cy.wait(['@header', '@invalidSummary']);
    cy.contains('h1', 'Example Support Agency');
    cy.get('#major-creditor-account-retry-summary').click();
    cy.wait('@summary');
    cy.contains('h2', 'Major creditor');
    cy.get('@header.all').should('have.length', 1);
  });

  it('AC3, AC4. opens Permission Denied after a denied read', { tags: tags() }, () => {
    interceptReads();
    cy.intercept(
      { method: 'GET', pathname: root + '/11753/at-a-glance' },
      { statusCode: 403, body: { status: 403, retriable: false, title: 'Permission denied' } },
    ).as('deniedSummary');
    setupMajorCreditorOverview();
    cy.wait('@deniedSummary');
    route().should('eq', '/error/permission-denied');
    cy.contains('main h1', 'You do not have permission for this');
    cy.get('#major-creditor-account-header').should('not.exist');
  });

  it('AC6–AC8. confirms matching versions after keyboard Refresh', { tags: tags() }, () => {
    interceptReads(header, summary, { header: '"v1"', summary: '"v2"' });
    setupMajorCreditorOverview();
    cy.wait(['@header', '@summary']);
    cy.contains('Some information on this page may be out of date.');
    interceptReads(
      { ...header, awaitingPayout: 125.5 },
      { ...summary, paymentMethod: 'Cheque' },
      { header: '"v3"', summary: '"v3"' },
    );
    cy.focused().should('have.id', 'major-creditor-account-heading');
    cy.press(Cypress.Keyboard.Keys.TAB);
    cy.focused().should('have.id', 'major-creditor-account-refresh');
    pressDashboardEnter();
    cy.wait(['@header', '@summary']);
    cy.contains('Information is up to date');
    cy.get('#major-creditor-account-payout').should('contain.text', '£125.50');
    cy.get('#major-creditor-payment-method').should('contain.text', 'Cheque');
    cy.get('#major-creditor-account-freshness-confirmation button').click();
    cy.get('#major-creditor-account-freshness-warning').should('not.exist');
    cy.get('#major-creditor-account-freshness-confirmation').should('not.exist');
  });
});
