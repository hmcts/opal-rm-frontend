import { MINOR_CREDITOR_ACCOUNT_DETAILS_MOCK as fullDetails } from 'src/app/flows/cases/services/opal-maintenance-service/mocks/opal-maintenance-minor-creditor-details.mock';
import { pressDashboardEnter } from '../../../support/utils/press-dashboard-enter';
import { MinorCreditorAccountDetailsSelectors as S } from '../../../shared/selectors/minor-creditor-account-details.selectors';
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
    { method: 'GET', pathname: path },
    {
      body: {
        ...fullDetails,
        creditorAccountId: accountHeader.creditorAccountId,
        partyId: accountHeader.partyId,
        kind: accountHeader.kind,
        name: accountHeader.name,
      },
      headers: { ETag: versions.header },
    },
  );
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
  it('AC2, AC5. shows the linked Respondent restriction badge supplied by the summary', { tags: tags() }, () => {
    interceptReads(header, { ...summary, respondent: { ...summary.respondent!, restricted: true } });
    cy.intercept('/opal-maintenance-service/respondent-accounts/**', cy.spy().as('respondentReads'));
    setupMinorCreditorOverview(detailsPath, true, null);
    cy.wait(['@header', '@summary']);
    cy.get(S.linkedRespondent)
      .find(S.respondentRestriction)
      .should('be.visible')
      .and('contain.text', 'RESTRICTED')
      .and('have.class', 'moj-badge--red');
    cy.get(S.linkedRespondent)
      .find('a')
      .should('have.attr', 'href', '/cases/account/respondent/11999/details')
      .and('have.attr', 'target', '_blank')
      .and('have.attr', 'rel', 'noopener noreferrer');
    cy.get('@respondentReads').should('not.have.been.called');
    cy.get('#minor-creditor-account-add-note').should('not.exist');
    cy.injectAxe({ axeCorePath: 'node_modules/axe-core/axe.min.js' });
    cy.checkA11y();
    cy.screenshot('minor-creditor-linked-respondent-restricted');
    cy.viewport(320, 800);
    cy.document().its('documentElement.scrollWidth').should('be.lte', 320);
    cy.screenshot('minor-creditor-linked-respondent-restricted-reflow');
  });

  for (const restricted of [false, null, undefined]) {
    it(
      `AC2. hides the linked Respondent restriction badge when its flag is ${String(restricted)}`,
      { tags: tags() },
      () => {
        interceptReads(header, { ...summary, respondent: { ...summary.respondent!, restricted } });
        setupMinorCreditorOverview(detailsPath, true, null);
        cy.wait(['@header', '@summary']);
        cy.get(S.linkedRespondent).should('contain.text', 'Synthetic RESPONDENT');
        cy.get(S.respondentRestriction).should('not.exist');
        if (restricted === undefined) cy.screenshot('minor-creditor-linked-respondent-unrestricted');
      },
    );
  }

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
      cy.contains('a', 'RM0011999')
        .should('have.attr', 'href', '/cases/account/respondent/11999/details')
        .and('have.attr', 'target', '_blank')
        .and('have.attr', 'rel', 'noopener noreferrer');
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
    setupMinorCreditorOverview(detailsPath, true, 44, true, undefined, 44);
    cy.get('#minor-creditor-account-add-note').click();
    route().should('eq', '/cases/account/minor-creditor/11751/note/add');
    cy.contains('h1', 'Add account note');
    cy.contains('a', 'Cancel').click();
    route().should('eq', detailsPath);
    cy.contains('h2', 'Respondent');
  });

  it('AC3. denies the note action for a user with permission only elsewhere', { tags: tags() }, () => {
    interceptReads();
    setupMinorCreditorOverview(detailsPath + '#creditor', true, 45, true, undefined, 45);
    cy.get('#minor-creditor-account-add-note')
      .should('have.attr', 'href', '/cases/account/minor-creditor/11751/note/add/permission-denied')
      .click();
    cy.contains('h1', 'You do not have permission');
    cy.contains('a', 'Go back').click();
    route().should('eq', detailsPath + '#creditor');
  });

  it('AC3. hides the note action when the user has no note permission', { tags: tags() }, () => {
    interceptReads();
    setupMinorCreditorOverview(detailsPath, true, null);
    cy.contains('h2', 'Respondent');
    cy.get('#minor-creditor-account-add-note').should('not.exist');
  });

  it('AC4. keeps the Summary error and code, then recovers on tab re-entry', { tags: tags() }, () => {
    interceptReads();
    let attempts = 0;
    cy.intercept({ pathname: root + '/11751/at-a-glance' }, (request) => {
      request.reply(
        ++attempts <= 2
          ? { statusCode: 503, body: { retriable: true, operation_id: 'synthetic-creditor-summary' } }
          : { body: summary, headers: { ETag: '"v1"' } },
      );
    }).as('summary');
    setupMinorCreditorOverview();
    cy.get('#minor-creditor-account-read-error-summary')
      .should('contain.text', 'There was a problem')
      .and('contain.text', 'Error code: synthetic-creditor-summary')
      .find('button, a')
      .should('not.exist');
    cy.contains('a', /^Creditor$/).click();
    cy.contains('a', 'At a glance').focus();
    pressDashboardEnter();
    cy.contains('h2', 'Respondent').should('be.visible');
    cy.focused().should('have.text', 'At a glance');
    cy.get('@header.all').should('have.length', 1);
    cy.get('@summary.all').should('have.length', 3);
    cy.get('#minor-creditor-account-read-error-summary').should('not.exist');
  });

  it('AC1, AC4. keeps the Header failure on Approved and opens on a later link selection', { tags: tags() }, () => {
    interceptApproved();
    interceptReads();
    let attempts = 0;
    cy.intercept({ pathname: root + '/11751/header-summary' }, (request) => {
      request.reply(
        ++attempts <= 2
          ? { statusCode: 503, body: { retriable: true, operation_id: 'synthetic-creditor-header' } }
          : { body: header, headers: { ETag: '"v1"' } },
      );
    }).as('header');
    setupMinorCreditorOverview(approvedPath);
    cy.contains('a', header.accountNumber).click();
    cy.contains('main [role="alert"]', 'There was a problem').should(
      'contain.text',
      'Error code: synthetic-creditor-header',
    );
    route().should('eq', approvedPath);
    cy.get('#minor-creditor-account-tabs').should('not.exist');
    cy.get('@summary.all').should('have.length', 0);
    cy.contains('a', header.accountNumber).click();
    cy.contains('h2', 'Respondent').should('be.visible');
    route().should('eq', detailsPath);
  });

  it('AC2, AC4. reads only Header for the Creditor tab until At a glance is selected', { tags: tags() }, () => {
    interceptReads();
    cy.intercept(
      { pathname: root + '/11751/at-a-glance' },
      { statusCode: 403, body: { status: 403, retriable: false } },
    ).as('hiddenSummary');
    setupMinorCreditorOverview(detailsPath + '#creditor');
    cy.get('#minor-creditor-account-tabs').should('be.visible');
    route().should('eq', detailsPath + '#creditor');
    cy.get('@hiddenSummary.all').should('have.length', 0);
    cy.contains('a', 'At a glance').click();
    cy.wait('@hiddenSummary');
    route().should('eq', '/error/permission-denied');
    cy.contains('main h1', 'You do not have permission').should('be.visible');
  });

  it('AC2, AC5, AC7. retains Header and fetches a changed Summary on tab re-entry', { tags: tags() }, () => {
    interceptReads();
    let reads = 0;
    let releaseSummary!: () => void;
    const pendingSummary = new Cypress.Promise<void>((resolve) => {
      releaseSummary = resolve;
    });
    cy.intercept({ pathname: root + '/11751/at-a-glance' }, (request) => {
      if (++reads === 1) {
        request.reply({ body: summary, headers: { ETag: '"v1"' } });
        return;
      }
      return pendingSummary.then(() =>
        request.reply({
          body: { ...summary, creditor: { ...summary.creditor, address: { lines: ['2 Updated Road'] } } },
          headers: { ETag: '"v2"' },
        }),
      );
    }).as('summary');
    setupMinorCreditorOverview();
    cy.contains('h2', 'Respondent').should('be.visible');
    cy.contains('a', /^Creditor$/).focus();
    pressDashboardEnter();
    cy.focused().should('have.text', 'Creditor');
    cy.contains('a', 'At a glance').focus();
    pressDashboardEnter();
    cy.get('#minor-creditor-account-heading').should('be.visible');
    cy.contains('p', 'Loading account details')
      .should('be.visible')
      .should(($loading) => {
        const tabs = $loading[0].ownerDocument.querySelector('#minor-creditor-account-tabs')!;
        expect($loading[0].getBoundingClientRect().top, 'loading below tabs').to.be.at.least(
          tabs.getBoundingClientRect().bottom,
        );
      });
    cy.focused().should('have.text', 'At a glance');
    cy.then(() => releaseSummary());
    cy.contains('p', 'Loading account details').should('not.exist');
    cy.contains('2 Updated Road').should('be.visible');
    cy.focused().should('have.text', 'At a glance');
    cy.press(Cypress.Keyboard.Keys.TAB);
    cy.focused().should('have.text', 'Creditor');
    cy.get('@header.all').should('have.length', 1);
    cy.get('@summary.all').should('have.length', 2);
    cy.get('#minor-creditor-account-freshness-warning').should('be.visible');
  });

  it('AC5, AC7–AC9. reaches inline Refresh from entry focus and confirms updated data', { tags: tags() }, () => {
    let headers = 0;
    let summaries = 0;
    cy.intercept({ pathname: root + '/11751/header-summary' }, (request) => {
      const refreshed = ++headers > 1;
      request.reply({
        body: refreshed ? { ...header, awaitingPayout: 125.5 } : header,
        headers: { ETag: refreshed ? '"v3"' : '"v1"' },
      });
    }).as('header');
    cy.intercept({ pathname: root + '/11751/at-a-glance' }, (request) => {
      const refreshed = ++summaries > 1;
      request.reply({
        body: {
          ...summary,
          paymentMethod: refreshed ? 'Cheque' : summary.paymentMethod,
          respondent: { ...summary.respondent!, restricted: !refreshed },
        },
        headers: { ETag: refreshed ? '"v3"' : '"v2"' },
      });
    }).as('summary');
    setupMinorCreditorOverview();
    cy.get(S.respondentRestriction).should('be.visible');
    cy.get('#minor-creditor-account-freshness-warning')
      .should('be.focused')
      .and('contain.text', 'Some information on this page may be out of date.')
      .should(($warning) => {
        const heading = $warning[0].ownerDocument.querySelector('#minor-creditor-account-heading')!;
        expect($warning[0].getBoundingClientRect().bottom).to.be.at.most(heading.getBoundingClientRect().top);
      });
    cy.get('opal-lib-moj-alert-content-text a#minor-creditor-account-refresh[role="link"]').should(
      'have.css',
      'display',
      'inline',
    );
    cy.press(Cypress.Keyboard.Keys.TAB);
    cy.focused().should('have.id', 'minor-creditor-account-refresh');
    pressDashboardEnter();
    cy.wait(['@header', '@summary', '@header', '@summary']);
    cy.get('#minor-creditor-account-payout').should('contain.text', '£125.50');
    cy.get('#minor-creditor-payment-method').should('contain.text', 'Cheque');
    cy.get(S.respondentRestriction).should('not.exist');
    cy.get('#minor-creditor-account-freshness-confirmation').should('contain.text', 'Information is up to date');
    cy.focused().should('have.id', 'minor-creditor-account-freshness-confirmation');
    cy.get('#minor-creditor-account-freshness-confirmation button').click();
    cy.get('#minor-creditor-account-freshness-warning').should('not.exist');
    cy.get('#minor-creditor-account-freshness-confirmation').should('not.exist');
  });

  it('AC8, AC9. refreshes Header on the Creditor placeholder and retains the warning', { tags: tags() }, () => {
    interceptReads(header, summary, { header: '"v1"', summary: '"v2"' });
    setupMinorCreditorOverview();
    cy.contains('a', /^Creditor$/).click();
    cy.get('#minor-creditor-account-header').should('be.visible');
    cy.intercept(
      { pathname: root + '/11751/header-summary' },
      { body: { ...header, awaitingPayout: 125.5 }, headers: { ETag: '"v2"' } },
    ).as('placeholderHeader');
    cy.get('#minor-creditor-account-refresh').should('not.have.attr', 'aria-disabled', 'true').click();
    cy.wait('@placeholderHeader');
    cy.get('#minor-creditor-account-payout').should('contain.text', '£125.50');
    cy.get('@summary.all').should('have.length', 1);
    cy.get('#minor-creditor-account-freshness-warning').should('be.visible');
    cy.get('#minor-creditor-account-freshness-confirmation').should('not.exist');
    route().should('eq', detailsPath + '#creditor');
  });
});
