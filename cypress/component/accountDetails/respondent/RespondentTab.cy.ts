import { RespondentAccountDetailsSelectors as S } from '../../../shared/selectors/respondent-account-details.selectors';
import { pressDashboardEnter } from '../../../support/utils/press-dashboard-enter';
import {
  RESPONDENT_ACCOUNT_AT_A_GLANCE_MOCK as summary,
  RESPONDENT_ACCOUNT_HEADER_MOCK as header,
} from 'src/app/flows/cases/services/opal-maintenance-service/mocks/opal-maintenance-respondent-account.mock';
import {
  RESPONDENT_ACCOUNT_PARTY_MOCK as party,
  RESPONDENT_ACCOUNT_SPARSE_PARTY_MOCK as sparseParty,
} from 'src/app/flows/cases/services/opal-maintenance-service/mocks/opal-maintenance-respondent-party.mock';
import {
  accountPath,
  detailsPath,
  interceptAccountRead,
  setupRespondentOverview,
  tabToFirstAccountControl,
} from './setup/respondent-overview.setup';
import { deniedProblemResponse } from './mocks/respondent-overview.mock';

const buildTags = (): string[] => [
  '@JIRA-STORY:PO-11755',
  '@JIRA-EPIC:PO-6507',
  '@JIRA-LABEL:release-1c-rm-account-details',
];
const tabUrl = detailsPath + '#respondent';
const apiRoot = '/opal-maintenance-service/respondent-accounts/' + header.respondentAccountId;
const partyUrl = apiRoot + '/respondent-account-parties/' + header.respondentAccountPartyId;
const editorUrl = accountPath + '/respondent/change';
const tab = S.respondentPartyDetails;

describe('PO-11755 Respondent tab', () => {
  it('opens directly with the Header relationship ID and shows the five populated cards', { tags: buildTags() }, () => {
    interceptAccountRead('header-summary', { body: header, headers: { ETag: '"v1"' } });
    cy.intercept({ method: 'GET', pathname: partyUrl }, { body: party, headers: { ETag: '"v1"' } }).as('party');
    setupRespondentOverview(tabUrl, true, { view: true, maintenance: 'owning' });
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
    cy.contains('h1', 'Change Respondent details');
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
    setupRespondentOverview(detailsPath, true, { view: true, maintenance: 'elsewhere' });
    cy.wait('@accountSummary');
    cy.get(S.addNote).click();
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
      const url = editorUrl + '#contact-details';
      setupRespondentOverview(url, true, {
        view: access !== 'no-view',
        maintenance: access === 'elsewhere' ? 'elsewhere' : access === 'view-only' ? undefined : 'owning',
      });
      if (access === 'owning') {
        cy.get('@respondentRouter').its('url').should('eq', url);
        cy.contains('h1', 'Change Respondent details');
        cy.contains('a', 'Cancel').should('have.attr', 'href', tabUrl);
      } else {
        cy.contains('h1', 'You do not have permission for this');
        if (access === 'elsewhere') cy.contains('a', 'Go back').should('have.attr', 'href', tabUrl);
        else cy.get('@respondentRouter').its('url').should('eq', '/error/permission-denied');
      }
      cy.get('@accountHeader.all').should('have.length', access === 'no-view' ? 0 : 1);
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

  it('retries a malformed party response without reloading Header', { tags: buildTags() }, () => {
    interceptAccountRead('header-summary', { body: header });
    cy.intercept({ method: 'GET', pathname: partyUrl }, { body: party }).as('party');
    cy.intercept({ method: 'GET', pathname: partyUrl, times: 1 }, { body: {} }).as('failedParty');
    setupRespondentOverview(tabUrl, true, { view: true });
    cy.wait('@failedParty');
    cy.get(S.accountNumber).should('contain.text', header.accountNumber);
    cy.get(S.retry('party')).focus();
    pressDashboardEnter();
    cy.wait('@party');
    cy.get(tab).contains('08 June 1982 (Age 43)');
    cy.focused().should('match', S.respondentPartyHeading);
    cy.get('@accountHeader.all').should('have.length', 1);
  });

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
      { method: 'GET', pathname: apiRoot + '/respondent-account-parties/' + nextId },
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
