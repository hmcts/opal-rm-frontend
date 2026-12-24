import { RESPONDENT_EDIT_PARTY_MOCK as party } from 'src/app/flows/services/opal-maintenance-service/mocks/opal-maintenance-respondent-edit.mock';
import { RespondentAccountDetailsSelectors as S } from '../../../shared/selectors/respondent-account-details.selectors';
import { RESPONDENT_AUTHORITY_MOCKS as mocks } from 'src/app/flows/services/opal-maintenance-service/mocks/opal-maintenance-respondent-authority.mock';
import {
  RESPONDENT_ACCOUNT_HEADER_MOCK as header,
  RESPONDENT_ACCOUNT_AT_A_GLANCE_MOCK as summary,
} from 'src/app/flows/services/opal-maintenance-service/mocks/opal-maintenance-respondent-account.mock';
import { headerRefreshProblemResponse, deniedProblemResponse } from './mocks/respondent-overview.mock';
import {
  accountPath,
  detailsPath,
  accountReadPath,
  interceptAccountRead,
  setupRespondentOverview,
  tabToFirstAccountControl,
} from './setup/respondent-overview.setup';

const buildTags = (): string[] => [
  '@JIRA-STORY:PO-11760',
  '@JIRA-EPIC:PO-6507',
  '@JIRA-LABEL:release-1c-rm-account-details',
];
const tabUrl = detailsPath + '#authority';
const editorUrl = accountPath + '/authority/change';
const authorityPath = accountReadPath(header.respondentAccountId, 'authority');

function tabToAuthority(remaining = 16): Cypress.Chainable<JQuery<HTMLElement>> {
  return cy.press(Cypress.Keyboard.Keys.TAB).then(() =>
    cy.document().then((document) => {
      if (document.activeElement?.matches(S.tab('authority')) || remaining === 1)
        return cy.get(S.tab('authority')).should('be.focused');
      return tabToAuthority(remaining - 1);
    }),
  );
}

describe('PO-11760 Authority tab', () => {
  beforeEach(() => {
    cy.intercept('GET', '**/major-creditors*', { body: { count: 0, refData: [] } }).as('authorityLookup');
    interceptAccountRead('header-summary', { body: header, headers: { ETag: '"v1"' } });
    interceptAccountRead('at-a-glance', { body: summary, headers: { ETag: '"v1"' } });
    interceptAccountRead('authority', { body: mocks.populated, headers: { ETag: '"v1"' } });
  });

  it(
    'AC1, AC2, AC5. reads Header first and renders the design with no hidden reads, lookup or mutation',
    { tags: buildTags() },
    () => {
      const hiddenRead = cy.spy().as('hiddenRead');
      cy.intercept('GET', '**/respondent-accounts/*/at-a-glance', hiddenRead);
      cy.intercept('GET', '**/respondent-accounts/*/respondent-account-party', hiddenRead);
      const prohibited = cy.spy().as('prohibited');
      cy.intercept(
        { method: '+(POST|PUT|PATCH|DELETE)', pathname: '/opal-maintenance-service/respondent-accounts/**' },
        prohibited,
      );
      cy.intercept('GET', '**/major-creditors*', prohibited);
      let headerRead = false;
      interceptAccountRead('header-summary', (request) => {
        headerRead = true;
        request.reply({ body: header, headers: { ETag: '"v1"' } });
      });
      interceptAccountRead('authority', (request) => {
        expect(headerRead, 'Header precedes Authority').to.eq(true);
        expect(request.query).to.deep.eq({});
        request.reply({ body: mocks.populated, headers: { ETag: '"v1"' } });
      });
      setupRespondentOverview(tabUrl, true, { view: true, maintenance: 'owning' });
      cy.wait('@accountAuthority');
      cy.get('main h1').should('contain.text', 'Ms Alex TEST');
      cy.get(S.authorityHeading).should('match', 'h2').and('have.text', 'Authority details');
      cy.get(S.authorityCard).find('h3').should('have.text', 'Central authority details');
      cy.get(S.authorityCard)
        .find('dt')
        .should(($rows) =>
          expect($rows.toArray().map((row) => row.textContent?.trim())).to.deep.eq([
            'REMO reference',
            'Central authority’s reference',
            'Central authority name',
          ]),
        );
      cy.get(S.authorityCard)
        .should('contain.text', 'SYN-REMO-001')
        .and('contain.text', 'SYN-CA-002')
        .and('contain.text', 'Synthetic Central Authority');
      cy.get(S.authorityChange).should('have.attr', 'href', editorUrl);
      cy.get(S.authorityDetails).find('a').should('have.length', 1);
      cy.get(S.authorityDetails).find('button,input,select').should('not.exist');
      cy.get(S.authorityDivider)
        .should('have.css', 'border-bottom-width', '4px')
        .and('have.css', 'border-bottom-color', 'rgb(29, 112, 184)');
      cy.injectAxe({ axeCorePath: 'node_modules/axe-core/axe.min.js' });
      cy.checkA11y();
      cy.screenshot('authority-populated');
      cy.viewport(320, 800);
      cy.document().its('documentElement.scrollWidth').should('be.lte', 320);
      cy.screenshot('authority-reflow');
      cy.get('@hiddenRead').should('not.have.been.called');
      cy.get('@prohibited').should('not.have.been.called');
    },
  );

  for (const state of ['partial', 'none', 'retainedReferences'] as const) {
    it(
      `AC2, AC4. displays ${state} without inventing an association or clearing stored references`,
      { tags: buildTags() },
      () => {
        interceptAccountRead('authority', { body: mocks[state] });
        setupRespondentOverview(tabUrl, true, { view: true, maintenance: 'owning' });
        cy.wait('@accountAuthority').its('response.body').should('deep.eq', mocks[state]);
        cy.get(S.authorityCard)
          .find('dd .govuk-visually-hidden')
          .should('have.length', state === 'partial' ? 2 : 3)
          .each(($value) => expect($value.text()).to.eq('No data'));
        cy.get(S.authorityCard).should('not.contain.text', 'None provided').and('not.contain.text', 'SYN-RETAINED');
        cy.get(S.authorityChange).should('be.visible');
        cy.screenshot('authority-' + state);
      },
    );
  }

  it('AC4, AC5. announces a slow active read below the tabs with the Header retained', { tags: buildTags() }, () => {
    let release!: () => void;
    const held = new Cypress.Promise<void>((resolve) => {
      release = resolve;
    });
    interceptAccountRead('authority', (request) => held.then(() => request.reply({ body: mocks.populated })));
    setupRespondentOverview(tabUrl, true, { view: true });
    cy.get(S.readStatus).should('contain.text', 'Loading account details').and('have.attr', 'aria-live', 'polite');
    cy.get(S.authorityDetails).should('not.exist');
    cy.get(S.accountNumber).should('contain.text', header.accountNumber);
    cy.get(S.readStatus).should(($status) =>
      expect(
        $status[0].compareDocumentPosition(Cypress.$(S.tab('authority'))[0]) & Node.DOCUMENT_POSITION_PRECEDING,
      ).not.to.eq(0),
    );
    cy.then(() => release());
    cy.get(S.authorityCard).should('contain.text', 'Synthetic Central Authority');
    cy.get(S.readStatus).should(($status) => expect($status.text().trim()).to.eq(''));
  });

  for (const maintenance of ['owning', 'elsewhere', undefined] as const) {
    it(
      `AC3, AC6. ${maintenance ?? 'no'} maintenance opens the correct action and returns to Authority`,
      { tags: buildTags() },
      () => {
        setupRespondentOverview(tabUrl, true, { view: true, maintenance });
        cy.wait('@accountAuthority');
        if (!maintenance) {
          cy.get(S.authorityChange).should('not.exist');
          cy.get(S.authorityCard).should('contain.text', 'Synthetic Central Authority');
          return;
        }
        cy.get(S.authorityChange).click();
        const denied = maintenance === 'elsewhere';
        cy.get('main h1').should(
          'contain.text',
          denied ? 'You do not have permission for this' : 'Central authority details',
        );
        cy.get('@respondentRouter')
          .its('url')
          .should('eq', editorUrl + (denied ? '/permission-denied' : ''));
        if (!denied) cy.get(S.saveAuthority).should('be.visible');
        cy.get('main a')
          .contains(denied ? 'Go back' : 'Cancel')
          .should('have.attr', 'href', tabUrl)
          .click();
        cy.get(S.tab('authority')).should('have.attr', 'aria-current', 'page');
        cy.get(S.authorityCard).should('contain.text', 'Synthetic Central Authority');
      },
    );
  }

  for (const action of ['authority/change', 'authority/change/permission-denied']) {
    it(`AC1, AC3, AC6. opens ${action} directly with the correct return context`, { tags: buildTags() }, () => {
      setupRespondentOverview(accountPath + '/' + action, true, { view: true, maintenance: 'owning' });
      cy.get('main h1').should(
        'contain.text',
        action.endsWith('permission-denied') ? 'You do not have permission for this' : 'Central authority details',
      );
      if (action === 'authority/change') cy.get(S.saveAuthority).should('be.visible');
      cy.get('main a')
        .contains(/Cancel|Go back/)
        .should('have.attr', 'href', tabUrl)
        .click();
      cy.get(S.authorityCard).should('be.visible');
    });
  }

  for (const release of [false, 'unresolved', true] as const) {
    it(
      `AC1, AC3. blocks direct Authority when release is ${release} and view permission is absent`,
      { tags: buildTags() },
      () => {
        setupRespondentOverview(tabUrl, release, { view: false });
        cy.get('@respondentRouter')
          .its('url')
          .should('eq', release === true ? '/error/permission-denied' : '/access-denied');
        cy.get('@accountAuthority.all').should('have.length', 0);
        cy.get(S.authorityDetails).should('not.exist');
      },
    );
  }

  it(
    'AC3, AC4. retains Authority after Change setup fails and recovers on another selection',
    { tags: buildTags() },
    () => {
      setupRespondentOverview(tabUrl, true, { view: true, maintenance: 'owning' });
      cy.wait('@accountAuthority');
      cy.intercept(
        { method: 'GET', pathname: accountReadPath(header.respondentAccountId, 'header-summary'), times: 2 },
        headerRefreshProblemResponse,
      ).as('failedSetup');
      cy.get(S.authorityChange).click();
      cy.wait(['@failedSetup', '@failedSetup']);
      cy.get('@respondentRouter').its('url').should('eq', tabUrl);
      cy.contains('Error code: ' + headerRefreshProblemResponse.body.operation_id);
      cy.get(S.authorityChange).click();
      cy.wait('@authorityLookup');
      cy.get(S.authorityRemo).should('have.value', mocks.populated.authority.remoReference);
    },
  );

  it(
    'AC4. distinguishes a failed read from empty and recovers by re-entering the tab without Retry',
    { tags: buildTags() },
    () => {
      cy.intercept({ method: 'GET', pathname: authorityPath, times: 2 }, headerRefreshProblemResponse).as(
        'failedAuthority',
      );
      setupRespondentOverview(tabUrl, true, { view: true });
      cy.wait(['@failedAuthority', '@failedAuthority']);
      cy.get(S.error('authority'))
        .should('contain.text', headerRefreshProblemResponse.body.operation_id)
        .find('button,a')
        .should('not.exist');
      cy.get(S.authorityCard).should('not.exist');
      cy.get(S.tab('at-a-glance')).click();
      cy.wait('@accountSummary');
      cy.get(S.tab('authority')).click();
      cy.get(S.authorityCard).should('contain.text', 'Synthetic Central Authority');
      cy.get('@accountHeader.all').should('have.length', 1);
    },
  );

  it(
    'AC4, AC7. should clear the Respondent Refresh confirmation while Authority loads and recover after a 204',
    { tags: buildTags() },
    () => {
      const partyPath =
        '/opal-maintenance-service/respondent-accounts/' + header.respondentAccountId + '/respondent-account-party';
      const current = { ETag: '"v3"' };
      cy.intercept({ method: 'GET', pathname: partyPath }, { body: party, headers: { ETag: '"v2"' } }).as('party');
      setupRespondentOverview(detailsPath + '#respondent', true, { view: true });
      cy.wait('@party');
      cy.get(S.warning).should('be.visible');
      interceptAccountRead('header-summary', { body: { ...header, accountNumber: 'RM9911748' }, headers: current });
      cy.intercept({ method: 'GET', pathname: partyPath }, { body: { ...party, age: 44 }, headers: current }).as(
        'updatedParty',
      );
      tabToFirstAccountControl();
      cy.press(Cypress.Keyboard.Keys.ENTER);
      cy.wait('@updatedParty');
      cy.get(S.accountNumber).should('contain.text', 'RM9911748');
      cy.get(S.respondentPartyDetails).should('contain.text', 'Age 44');
      cy.get(S.confirmation).should('contain.text', 'Information is up to date');

      let release!: () => void;
      const held = new Cypress.Promise<void>((resolve) => {
        release = resolve;
      });
      const started = cy.spy().as('authorityStarted');
      interceptAccountRead('authority', { body: mocks.populated, headers: current });
      cy.intercept({ method: 'GET', pathname: authorityPath, times: 1 }, (request) => {
        started();
        return held.then(() => request.reply({ statusCode: 204 }));
      }).as('emptyAuthority');
      tabToAuthority();
      cy.press(Cypress.Keyboard.Keys.ENTER);
      cy.get('@authorityStarted').should('have.been.calledOnce');
      cy.get(S.readStatus).should('contain.text', 'Loading account details');
      cy.get(S.tab('authority')).should('be.focused');
      cy.get(S.confirmation).should('not.exist');
      cy.get('@accountSummary.all').should('have.length', 0);
      cy.get('@updatedParty.all').should('have.length', 1);
      cy.then(() => release());
      cy.wait('@emptyAuthority').its('response.statusCode').should('eq', 204);
      cy.get(S.error('authority'))
        .should('have.length', 1)
        .and('contain.text', 'There was a problem')
        .find('button,a')
        .should('not.exist');
      cy.get(S.confirmation).should('not.exist');
      cy.get(S.tab('respondent')).click();
      cy.wait('@updatedParty');
      cy.get(S.tab('authority')).click();
      cy.get(S.authorityCard).should('contain.text', 'Synthetic Central Authority');
      cy.get(S.error('authority')).should('not.exist');
      cy.get(S.confirmation).should('not.exist');
    },
  );

  it('AC4. uses the shared Permission Denied page for a terminal Authority refusal', { tags: buildTags() }, () => {
    interceptAccountRead('authority', deniedProblemResponse);
    setupRespondentOverview(tabUrl, true, { view: true });
    cy.get('@respondentRouter').its('url').should('eq', '/error/permission-denied');
    cy.get(S.header).should('not.exist');
  });

  it(
    'AC5, AC7. Refresh reads Header first and confirms changed Authority values only after the active read settles',
    { tags: buildTags() },
    () => {
      interceptAccountRead('authority', { body: mocks.populated, headers: { ETag: '"v2"' } });
      setupRespondentOverview(tabUrl, true, { view: true });
      cy.wait('@accountAuthority');
      interceptAccountRead('header-summary', { body: { ...header, arrears: 126.5 }, headers: { ETag: '"v3"' } });
      let release!: () => void;
      const held = new Cypress.Promise<void>((resolve) => {
        release = resolve;
      });
      const started = cy.spy().as('refreshAuthorityStarted');
      interceptAccountRead('authority', (request) => {
        started();
        return held.then(() => request.reply({ body: mocks.none, headers: { ETag: '"v3"' } }));
      });
      tabToFirstAccountControl();
      cy.press(Cypress.Keyboard.Keys.ENTER);
      cy.get('@refreshAuthorityStarted').should('have.been.calledOnce');
      cy.get(S.header).should('contain.text', '£126.50');
      cy.get(S.refresh).should('have.attr', 'aria-disabled', 'true');
      cy.get(S.confirmation).should('not.exist');
      cy.get(S.tab('authority')).focus();
      cy.then(() => release());
      cy.get(S.authorityCard).find('dd .govuk-visually-hidden').should('have.length', 3);
      cy.get(S.confirmation).should('contain.text', 'Information is up to date');
      cy.get(S.tab('authority')).should('be.focused');
    },
  );

  for (const etag of [undefined, '"different"']) {
    it(`AC7. retains the warning when refreshed Authority has ${etag ?? 'no ETag'}`, { tags: buildTags() }, () => {
      interceptAccountRead('authority', { body: mocks.populated, headers: { ETag: '"v2"' } });
      setupRespondentOverview(tabUrl, true, { view: true });
      cy.wait('@accountAuthority');
      interceptAccountRead('header-summary', { body: header, headers: { ETag: '"v3"' } });
      interceptAccountRead('authority', { body: mocks.partial, headers: etag ? { ETag: etag } : {} });
      cy.get(S.refresh).click();
      cy.wait('@accountAuthority');
      cy.get(S.warning).should('be.visible');
      cy.get(S.confirmation).should('not.exist');
      cy.get(S.authorityCard).find('dd .govuk-visually-hidden').should('have.length', 2);
    });
  }

  it(
    'AC4, AC7. reloads Authority on tab re-entry after a failed Header Refresh and keeps the warning',
    { tags: buildTags() },
    () => {
      interceptAccountRead('authority', { body: mocks.populated, headers: { ETag: '"v2"' } });
      setupRespondentOverview(tabUrl, true, { view: true });
      cy.wait('@accountAuthority');
      cy.get(S.authorityCard).should('contain.text', 'Synthetic Central Authority');
      cy.get(S.warning).should('be.visible');
      cy.intercept(
        { method: 'GET', pathname: accountReadPath(header.respondentAccountId, 'header-summary'), times: 2 },
        headerRefreshProblemResponse,
      ).as('failedHeader');
      cy.get(S.refresh).click();
      cy.wait(['@failedHeader', '@failedHeader']);
      cy.get(S.error('header')).should('contain.text', headerRefreshProblemResponse.body.operation_id);
      cy.get('@accountAuthority.all').should('have.length', 1);

      interceptAccountRead('authority', { body: mocks.partial, headers: { ETag: '"v2"' } });
      cy.get(S.tab('at-a-glance')).click();
      cy.wait('@accountSummary');
      cy.get(S.tab('authority')).click();
      cy.wait('@accountAuthority');
      cy.get('@accountAuthority.all').should('have.length', 2);
      cy.get(S.authorityCard).find('dd .govuk-visually-hidden').should('have.length', 2);
      cy.get(S.warning).should('be.visible');
      cy.get(S.confirmation).should('not.exist');
      cy.get(S.error('header')).should('contain.text', headerRefreshProblemResponse.body.operation_id);
      cy.get('@failedHeader.all').should('have.length', 2);
    },
  );

  it(
    'AC5. switches tabs using native Tab/Enter and continues from the selected Authority link to Change',
    { tags: buildTags() },
    () => {
      setupRespondentOverview(detailsPath, true, { view: true, maintenance: 'owning' });
      cy.wait('@accountSummary');
      tabToAuthority();
      cy.press(Cypress.Keyboard.Keys.ENTER);
      cy.get(S.tab('authority')).should('be.focused').and('have.attr', 'aria-current', 'page');
      cy.get(S.authorityCard).should('be.visible');
      cy.press(Cypress.Keyboard.Keys.TAB);
      cy.get(S.authorityChange).should('be.focused');
      cy.press(Cypress.Keyboard.Keys.ENTER);
      cy.wait('@authorityLookup');
      cy.get(S.authorityRemo).should('have.value', mocks.populated.authority.remoReference);
    },
  );
  it(
    'AC3, AC4, AC7. keeps the error code and retained card when Change setup fails during Refresh',
    { tags: buildTags() },
    () => {
      interceptAccountRead('authority', { body: mocks.populated, headers: { ETag: '"v2"' } });
      setupRespondentOverview(tabUrl, true, { view: true, maintenance: 'owning' });
      cy.wait('@accountAuthority');
      interceptAccountRead('header-summary', { body: header, headers: { ETag: '"v3"' } });
      let release!: () => void;
      const held = new Cypress.Promise<void>((resolve) => {
        release = resolve;
      });
      const started = cy.spy().as('interruptedAuthorityStarted');
      interceptAccountRead('authority', (request) => {
        started();
        return held.then(() => request.reply({ body: mocks.populated, headers: { ETag: '"v3"' } }));
      });
      cy.get(S.refresh).click();
      cy.get('@interruptedAuthorityStarted').should('have.been.calledOnce');
      cy.intercept(
        { method: 'GET', pathname: accountReadPath(header.respondentAccountId, 'header-summary'), times: 2 },
        headerRefreshProblemResponse,
      ).as('failedChangeSetup');
      cy.get(S.authorityChange).click();
      cy.wait(['@failedChangeSetup', '@failedChangeSetup']);
      cy.get('@respondentRouter').its('url').should('eq', tabUrl);
      cy.get(S.error('authority'))
        .should('contain.text', headerRefreshProblemResponse.body.operation_id)
        .find('button,a')
        .should('not.exist');
      cy.get(S.authorityCard).should('contain.text', 'Synthetic Central Authority');
      cy.get(S.refresh).should('not.have.attr', 'aria-disabled');
      cy.get(S.readStatus).should(($status) => expect($status.text().trim()).to.eq(''));
      cy.then(() => release());
      cy.get(S.error('authority')).should('contain.text', headerRefreshProblemResponse.body.operation_id);
      cy.get('@interruptedAuthorityStarted').should('have.been.calledOnce');
      cy.get(S.authorityChange).click();
      cy.wait('@authorityLookup');
      cy.get(S.authorityRemo).should('have.value', mocks.populated.authority.remoReference);
    },
  );
});
