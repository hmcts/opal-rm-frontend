import { RESPONDENT_EDIT_PARTY_MOCK as party } from 'src/app/flows/cases/services/opal-maintenance-service/mocks/opal-maintenance-respondent-edit.mock';
import { respondentChangeCountries } from './mocks/respondent-change.mock';
import { RESPONDENT_AUTHORITY_MOCKS as authorityMocks } from 'src/app/flows/cases/services/opal-maintenance-service/mocks/opal-maintenance-respondent-authority.mock';
import { RespondentAccountDetailsSelectors as S } from '../../../shared/selectors/respondent-account-details.selectors';
import { pressDashboardEnter } from '../../../support/utils/press-dashboard-enter';
import {
  RESPONDENT_ACCOUNT_AT_A_GLANCE_MOCK as summary,
  RESPONDENT_ACCOUNT_HEADER_MOCK as header,
} from 'src/app/flows/cases/services/opal-maintenance-service/mocks/opal-maintenance-respondent-account.mock';
import { RESPONDENT_ACCOUNT_SPARSE_PARTY_MOCK as sparseParty } from 'src/app/flows/cases/services/opal-maintenance-service/mocks/opal-maintenance-respondent-party.mock';
import {
  accountPath,
  detailsPath,
  interceptAccountRead,
  setupRespondentOverview,
  tabToFirstAccountControl,
} from './setup/respondent-overview.setup';
import { deniedProblemResponse, headerRefreshProblemResponse } from './mocks/respondent-overview.mock';

const buildTags = (): string[] => [
  '@JIRA-STORY:PO-11755',
  '@JIRA-EPIC:PO-6507',
  '@JIRA-LABEL:release-1c-rm-account-details',
];
const tabUrl = detailsPath + '#respondent';
const apiRoot = '/opal-maintenance-service/respondent-accounts/' + header.respondentAccountId;
const partyUrl = apiRoot + '/respondent-account-party';
const editorUrl = accountPath + '/respondent/change';
const tab = S.respondentPartyDetails;

describe('PO-11755 Respondent tab', () => {
  beforeEach(() => {
    cy.intercept('GET', '/opal-maintenance-service/countries*', { body: respondentChangeCountries });
    interceptAccountRead('authority', { body: authorityMocks.populated, headers: { ETag: '"v1"' } });
  });
  it('opens directly with the Header relationship ID and shows the five populated cards', { tags: buildTags() }, () => {
    interceptAccountRead('header-summary', { body: header, headers: { ETag: '"v1"' } });
    cy.intercept({ method: 'GET', pathname: partyUrl }, { body: party, headers: { ETag: '"v1"' } }).as('party');
    setupRespondentOverview(tabUrl, true, { view: true, maintenance: 'owning', notes: 44 });
    cy.wait(['@accountHeader', '@party']);
    cy.get('@party').its('request.query').should('deep.equal', {});
    cy.get(S.accountNumber).should('contain.text', header.accountNumber);
    cy.get(S.addNote).should('have.attr', 'href', accountPath + '/note/add');
    cy.get(tab).find('h2').should('have.length', 5);
    cy.get(tab).contains('08 June 1982 (Age 43)');
    cy.get(tab).contains('Respondent’s personal information should not be shared.');
    cy.get(tab).contains('Example contact');
    cy.get(tab).contains('Example employer');
    cy.contains('dt', /^Aliases$/)
      .next('dd')
      .find('span')
      .should(($aliases) => {
        expect($aliases.toArray().map((alias) => alias.textContent?.trim())).to.deep.equal([
          'First EXAMPLE',
          'Second EXAMPLE',
        ]);
      });
    for (const section of [
      'party-details',
      'contact-details',
      'third-party-details',
      'employment-details',
      'restrictions',
    ]) {
      cy.get(S.changeRespondentSection(section)).should('have.attr', 'href', editorUrl + '#' + section);
    }
    cy.injectAxe({ axeCorePath: 'node_modules/axe-core/axe.min.js' });
    cy.checkA11y();
    cy.screenshot('respondent-tab-populated');
    cy.viewport(320, 800);
    cy.document().its('documentElement.scrollWidth').should('be.lte', 320);
    cy.screenshot('respondent-tab-reflow');
    cy.get(S.changeRespondentSection('contact-details')).focus();
    pressDashboardEnter();
    cy.get('@respondentRouter')
      .its('url')
      .should('eq', editorUrl + '#contact-details');
    cy.contains('h1', /^Respondent details$/).should('be.visible');
  });

  it(
    'AC3, AC4, AC5. keeps the Respondent tab and shared error code after Change Header retries fail',
    { tags: buildTags() },
    () => {
      let headerReads = 0;
      interceptAccountRead('header-summary', (request) => {
        headerReads++;
        request.reply(
          headerReads === 2 || headerReads === 3
            ? { statusCode: 503, body: { retriable: true, operation_id: 'CHANGE-HEADER' } }
            : { body: header },
        );
      });
      cy.intercept({ method: 'GET', pathname: partyUrl }, { body: party, headers: { ETag: '"v1"' } }).as('party');
      setupRespondentOverview(tabUrl, true, { view: true, maintenance: 'owning' });
      cy.wait(['@accountHeader', '@party']);
      cy.get(S.changeRespondentSection('contact-details')).click();
      cy.wait(['@accountHeader', '@accountHeader']);
      cy.get('@respondentRouter').its('url').should('eq', tabUrl);
      cy.get(tab).should('be.visible');
      cy.contains('main [role="alert"]', 'There was a problem')
        .should('be.visible')
        .and('contain.text', 'You can try again. If the problem persists, contact the service desk.')
        .and('contain.text', 'Error code: CHANGE-HEADER')
        .find('a,button')
        .should('not.exist');
      cy.get('@party.all').should('have.length', 1);
      cy.get(S.changeRespondentSection('contact-details')).click();
      cy.wait('@accountHeader');
      cy.get('@respondentRouter')
        .its('url')
        .should('eq', editorUrl + '#contact-details');
      cy.contains('h1', /^Respondent details$/).should('be.visible');
    },
  );

  it('AC2. accepts string party identifiers and retains the numeric account context', { tags: buildTags() }, () => {
    interceptAccountRead('header-summary', { body: header });
    cy.intercept(
      { method: 'GET', pathname: partyUrl },
      {
        body: {
          ...party,
          respondentAccountId: String(header.respondentAccountId),
          respondentAccountPartyId: String(header.respondentAccountPartyId),
          partyId: String(party.partyId),
        },
      },
    ).as('party');
    setupRespondentOverview(tabUrl, true, { view: true, maintenance: 'owning' });
    cy.wait(['@accountHeader', '@party']);
    cy.get(tab).should('contain.text', 'Synthetic information');
    cy.get(S.error('party')).should('not.exist');
    cy.get(S.changeRespondentSection('contact-details')).should('have.attr', 'href', editorUrl + '#contact-details');
    cy.get(S.accountNumber).should('contain.text', header.accountNumber);
  });

  it(
    'reuses the Header on tab navigation and shows sparse values without Change actions',
    { tags: buildTags() },
    () => {
      interceptAccountRead('header-summary', { body: header });
      interceptAccountRead('at-a-glance', { body: summary });
      cy.intercept(
        { method: 'GET', pathname: partyUrl },
        { body: { ...sparseParty, dateOfBirth: '2026-01-01', age: 0 } },
      ).as('party');
      setupRespondentOverview(detailsPath, true, { view: true });
      cy.wait(['@accountHeader', '@accountSummary']);
      cy.get(S.addNote).should('not.exist');
      cy.get(S.moreActions).should('not.exist');
      cy.get(S.tab('respondent')).click();
      cy.wait('@party');
      cy.get('@accountHeader.all').should('have.length', 1);
      cy.get('@respondentRouter').its('url').should('eq', tabUrl);
      cy.get(tab).contains('01 January 2026 (Age 0)');
      cy.contains('section', 'Third party details').contains('None provided');
      cy.contains('section', 'Employer details').contains('None provided');
      cy.get(S.addNote).should('not.exist');
      cy.get(S.moreActions).should('not.exist');
      cy.get(tab).find('a').should('not.exist');
      cy.get(tab).contains('Reason for restriction').should('not.exist');

      cy.get(S.tab('at-a-glance')).click();
      cy.intercept({ method: 'GET', pathname: partyUrl, times: 1 }, { body: sparseParty }).as('partyWithoutDob');
      cy.get(S.tab('respondent')).click();
      cy.wait('@partyWithoutDob');
      cy.contains('dt', 'Date of birth').next('dd').contains('No data');

      cy.get(S.tab('at-a-glance')).click();
      cy.intercept(
        { method: 'GET', pathname: partyUrl, times: 1 },
        { body: { ...sparseParty, dateOfBirth: '2000-02-29' } },
      ).as('partyWithoutAge');
      cy.get(S.tab('respondent')).click();
      cy.wait('@partyWithoutAge');
      cy.contains('dt', 'Date of birth').next('dd').should('have.text', '29 February 2000');
    },
  );

  it('returns to the Respondent tab after owning-unit permission denial', { tags: buildTags() }, () => {
    interceptAccountRead('header-summary', { body: header });
    cy.intercept({ method: 'GET', pathname: partyUrl }, { body: sparseParty }).as('party');
    interceptAccountRead('at-a-glance', { body: summary });
    setupRespondentOverview(detailsPath, true, { view: true, maintenance: 'elsewhere', notes: 45 });
    cy.wait('@accountSummary');
    cy.get(S.addNote)
      .should('have.attr', 'href', accountPath + '/note/add/permission-denied')
      .click();
    cy.contains('h1', 'You do not have permission for this');
    cy.contains('a', 'Go back').click();
    cy.get('@respondentRouter').its('url').should('eq', detailsPath);
    cy.get(S.tab('respondent')).click();
    cy.wait('@party');
    cy.get(S.addNote).click();
    cy.contains('h1', 'You do not have permission for this');
    cy.contains('a', 'Go back').click();
    cy.get('@respondentRouter').its('url').should('eq', tabUrl);
    cy.wait('@party');
    cy.get(S.changeRespondentSection('employment-details')).click();
    cy.contains('h1', 'You do not have permission for this');
    cy.contains('a', 'Go back').click();
    cy.get('@respondentRouter').its('url').should('eq', tabUrl);
    cy.wait('@party');
    cy.get(tab).should('be.visible');
  });

  for (const access of ['owning', 'elsewhere', 'view-only', 'no-view'] as const) {
    it(`checks ${access} permission on direct entry to the Change destination`, { tags: buildTags() }, () => {
      interceptAccountRead('header-summary', { body: header });
      cy.intercept({ method: 'GET', pathname: partyUrl }, { body: party, headers: { ETag: '"v1"' } });
      const url = editorUrl + '#contact-details';
      setupRespondentOverview(url, true, {
        view: access !== 'no-view',
        maintenance: access === 'elsewhere' ? 'elsewhere' : access === 'view-only' ? undefined : 'owning',
      });
      if (access === 'owning') {
        cy.get('@respondentRouter').its('url').should('eq', url);
        cy.contains('h1', /^Respondent details$/).should('be.visible');
        cy.get('@accountHeader.all').should('have.length', 1);
        cy.get('#create_casefile_respondent_details_first_names').should('be.visible');
        cy.contains('a', 'Cancel').click();
        cy.get('@respondentRouter').its('url').should('eq', tabUrl);
      } else {
        cy.contains('h1', 'You do not have permission for this');
        if (access === 'elsewhere') cy.contains('a', 'Go back').should('have.attr', 'href', tabUrl);
        else cy.get('@respondentRouter').its('url').should('eq', '/error/permission-denied');
      }
      if (access !== 'owning') cy.get('@accountHeader.all').should('have.length', access === 'no-view' ? 0 : 1);
    });
  }

  for (const release of [false, 'unresolved', true] as const) {
    it(`sends no account read when direct tab entry is blocked with release ${release}`, { tags: buildTags() }, () => {
      interceptAccountRead('header-summary', { body: header });
      cy.intercept({ method: 'GET', pathname: partyUrl }, { body: party }).as('party');
      setupRespondentOverview(tabUrl, release, { view: release !== true });
      cy.get('@respondentRouter')
        .its('url')
        .should('eq', release === true ? '/error/permission-denied' : '/access-denied');
      cy.get('@accountHeader.all').should('have.length', 0);
      cy.get('@party.all').should('have.length', 0);
    });
  }

  it(
    'AC4, AC5. recovers a failed party read through tab re-entry without reloading Header',
    { tags: buildTags() },
    () => {
      interceptAccountRead('header-summary', { body: header });
      cy.intercept({ method: 'GET', pathname: partyUrl }, { body: party }).as('party');
      cy.intercept(
        { method: 'GET', pathname: partyUrl, times: 2 },
        {
          statusCode: 503,
          body: {
            title: 'There was a problem',
            detail: 'Synthetic party read failed',
            retriable: true,
            operation_id: 'PARTY-READ',
          },
        },
      ).as('failedParty');
      setupRespondentOverview(tabUrl, true, { view: true });
      cy.wait(['@failedParty', '@failedParty']);
      cy.get(S.accountNumber).should('contain.text', header.accountNumber);
      cy.get(S.error('party'))
        .should('contain.text', 'Synthetic party read failed')
        .and('contain.text', 'Error code: PARTY-READ')
        .find('button')
        .should('not.exist');
      cy.get(S.tab('authority')).click();
      cy.get(S.tab('respondent')).click();
      cy.wait('@party');
      cy.get(tab).contains('08 June 1982 (Age 43)');
      cy.get(S.error('party')).should('not.exist');
      cy.get('@accountHeader.all').should('have.length', 1);
    },
  );

  it(
    'AC2, AC5, AC8. keeps loading below the tabs and reloads the party against the retained Header on re-entry',
    { tags: buildTags() },
    () => {
      interceptAccountRead('header-summary', { body: header, headers: { ETag: '"v1"' } });
      interceptAccountRead('at-a-glance', { body: summary, headers: { ETag: '"v1"' } });
      let reads = 0;
      cy.intercept({ method: 'GET', pathname: partyUrl }, (request) => {
        reads++;
        request.reply({
          delay: 500,
          body: { ...party, otherPersonalInformation: `Synthetic read ${reads}` },
          headers: { ETag: reads === 1 ? '"v1"' : '"v2"' },
        });
      }).as('party');
      setupRespondentOverview(tabUrl, true, { view: true });
      cy.get(S.readStatus)
        .should('be.visible')
        .and('contain.text', 'Loading account details')
        .and(($status) => {
          const tabs = $status[0].ownerDocument.getElementById('respondent-account-tabs')!;
          expect($status[0].getBoundingClientRect().top).to.be.at.least(tabs.getBoundingClientRect().bottom);
        });
      cy.get(tab).should('not.exist');
      cy.wait('@party');
      cy.get(tab).should('contain.text', 'Synthetic read 1');
      cy.get(S.tab('at-a-glance')).click();
      cy.wait('@accountSummary');
      cy.get(S.tab('respondent')).click();
      cy.get(S.readStatus).should('contain.text', 'Loading account details');
      cy.get(S.accountNumber).should('contain.text', header.accountNumber);
      cy.get(tab).should('not.exist');
      cy.wait('@party');
      cy.get(tab).should('contain.text', 'Synthetic read 2').and('not.contain.text', 'Synthetic read 1');
      cy.get(S.warning).should('be.visible');
      cy.get('@accountHeader.all').should('have.length', 1);
    },
  );

  it('refreshes Header then the new relationship and confirms the new displayed data', { tags: buildTags() }, () => {
    const nextId = header.respondentAccountPartyId + 1;
    interceptAccountRead('header-summary', { body: header, headers: { ETag: '"v1"' } });
    cy.intercept({ method: 'GET', pathname: partyUrl }, { body: party, headers: { ETag: '"v2"' } }).as('party');
    setupRespondentOverview(tabUrl, true, { view: true });
    cy.wait('@party');
    cy.contains('Some information on this page may be out of date.');
    interceptAccountRead('header-summary', {
      body: { ...header, accountNumber: 'RM9911748', respondentAccountPartyId: nextId },
      headers: { ETag: '"v3"' },
    });
    cy.intercept(
      { method: 'GET', pathname: apiRoot + '/respondent-account-party' },
      {
        body: { ...party, respondentAccountPartyId: nextId, age: 44 },
        headers: { ETag: '"v3"' },
      },
    ).as('refreshedParty');
    tabToFirstAccountControl();
    pressDashboardEnter();
    cy.wait(['@accountHeader', '@refreshedParty']);
    cy.get(S.accountNumber).should('contain.text', 'RM9911748');
    cy.get(tab).contains('08 June 1982 (Age 44)');
    cy.contains('Information is up to date');
  });

  it(
    'AC4, AC5, AC8. recovers a failed Header refresh through Refresh and confirms both reloaded versions',
    { tags: buildTags() },
    () => {
      interceptAccountRead('header-summary', { body: header, headers: { ETag: '"v1"' } });
      interceptAccountRead('at-a-glance', { body: summary });
      cy.intercept({ method: 'GET', pathname: partyUrl }, { body: party, headers: { ETag: '"v2"' } }).as('party');
      setupRespondentOverview(tabUrl, true, { view: true });
      cy.wait(['@accountHeader', '@party']);
      cy.get(S.warning).should('be.visible');
      cy.intercept({ method: 'GET', pathname: apiRoot + '/header-summary', times: 2 }, headerRefreshProblemResponse).as(
        'failedHeader',
      );

      cy.get(S.refresh).click();
      cy.wait('@failedHeader').its('response.statusCode').should('eq', 503);
      cy.wait('@failedHeader').its('response.statusCode').should('eq', 503);
      cy.get('@failedHeader.all').should('have.length', 2);
      cy.get('@respondentRouter').its('url').should('eq', tabUrl);
      cy.get(S.error('header'))
        .should('be.visible')
        .and('contain.text', headerRefreshProblemResponse.body.title)
        .and('contain.text', headerRefreshProblemResponse.body.detail)
        .and('contain.text', 'Error code: ' + headerRefreshProblemResponse.body.operation_id)
        .find('a,button')
        .should('not.exist');
      cy.get(S.refresh).should('be.visible').and('not.have.attr', 'aria-disabled');
      cy.get(S.confirmation).should('not.exist');
      cy.get('@party.all').should('have.length', 1);

      const nextId = header.respondentAccountPartyId + 1;
      cy.intercept(
        { method: 'GET', pathname: apiRoot + '/header-summary' },
        {
          body: { ...header, accountNumber: 'RM9911748', respondentAccountPartyId: nextId },
          headers: { ETag: '"v3"' },
        },
      ).as('recoveredHeader');
      let releaseParty!: () => void;
      const heldParty = new Cypress.Promise<void>((resolve) => {
        releaseParty = resolve;
      });
      const recoveredPartyStarted = cy.spy().as('recoveredPartyStarted');
      cy.intercept({ method: 'GET', pathname: partyUrl }, (request) => {
        recoveredPartyStarted();
        return heldParty.then(() =>
          request.reply({
            body: { ...party, respondentAccountPartyId: nextId, age: 44 },
            headers: { ETag: '"v3"' },
          }),
        );
      }).as('recoveredParty');

      cy.get(S.refresh).click();
      cy.wait('@recoveredHeader');
      cy.get('@recoveredPartyStarted').should('have.been.calledOnce');
      cy.get(S.accountNumber).should('contain.text', 'RM9911748');
      cy.get(S.error('header')).should('not.exist');
      cy.get(S.warning).should('be.visible');
      cy.get(S.confirmation).should('not.exist');
      cy.then(() => releaseParty());
      cy.wait('@recoveredParty');
      cy.get(tab).should('contain.text', '08 June 1982 (Age 44)');
      cy.get(S.confirmation).should('be.visible').and('contain.text', 'Information is up to date');
      cy.get(S.warning).should('not.exist');
      cy.get('@recoveredHeader.all').should('have.length', 1);
      cy.get('@recoveredParty.all').should('have.length', 1);
      cy.get('@accountSummary.all').should('have.length', 0);
    },
  );

  it('removes the previously loaded party when Refresh is denied', { tags: buildTags() }, () => {
    interceptAccountRead('header-summary', { body: header, headers: { ETag: '"v1"' } });
    cy.intercept({ method: 'GET', pathname: partyUrl }, { body: party, headers: { ETag: '"v2"' } }).as('party');
    setupRespondentOverview(tabUrl, true, { view: true });
    cy.wait('@party');
    cy.get(tab).should('be.visible');
    cy.intercept({ method: 'GET', pathname: partyUrl }, deniedProblemResponse).as('deniedParty');
    cy.get(S.refresh).click();
    cy.wait('@deniedParty').its('response.statusCode').should('eq', 403);
    cy.get('@respondentRouter').its('url').should('eq', '/error/permission-denied');
    cy.get(tab).should('not.exist');
    cy.contains('Information is up to date').should('not.exist');
  });
});
