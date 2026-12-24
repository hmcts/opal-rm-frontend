import { APPLICANT_EDIT_DETAILS_MOCK as editDetails } from 'src/app/flows/services/opal-maintenance-service/mocks/opal-maintenance-applicant-edit.mock';
import { APPLICANT_EDIT_COUNTRIES_MOCK as editCountries } from 'src/app/flows/services/opal-maintenance-service/mocks/opal-maintenance-applicant-edit-countries.mock';
import { ApplicantAccountDetailsSelectors as S } from '../../../shared/selectors/applicant-account-details.selectors';
import type { Router } from '@angular/router';
import { setupApplicantOverview, detailsPath } from './applicant-overview.setup';
import { APPLICANT_ACCOUNT_HEADER_MOCK as header } from 'src/app/flows/services/opal-maintenance-service/mocks/opal-maintenance-applicant-account.mock';
import { APPLICANT_ACCOUNT_DETAILS_MOCK as details } from 'src/app/flows/services/opal-maintenance-service/mocks/opal-maintenance-applicant-details.mock';
import type { ApplicantAccountDetails } from 'src/app/flows/services/opal-maintenance-service/interfaces/opal-maintenance-applicant-details.interface';

const buildTags = () => ['@JIRA-STORY:PO-11757', '@JIRA-EPIC:PO-6507', '@JIRA-LABEL:release-1c-rm-account-details'];
const path = detailsPath + '#applicant';
const root = '/opal-maintenance-service/applicant-accounts/11749';
const change = '/cases/account/applicant/11749/applicant/change';
const card = (section: string) => '#applicant-tab-' + section + '-heading';
const ok = (body: object, etag = '"v1"') => ({ body, headers: { ETag: etag } });

function interceptDetails(body: ApplicantAccountDetails = details, version = '"v1"') {
  cy.intercept({ method: 'GET', pathname: root + '/header-summary' }, ok(header)).as('header');
  cy.intercept({ method: 'GET', pathname: root }, ok(body, version)).as('details');
}

describe('PO-11757 Applicant tab', () => {
  beforeEach(() => cy.intercept('GET', '/opal-maintenance-service/countries*', { body: editCountries }));
  it(
    'AC1, AC2, AC5, AC6. opens the five cards with one account ID and an ordered heading hierarchy',
    { tags: buildTags() },
    () => {
      interceptDetails();
      cy.intercept({ method: 'GET', pathname: root + '/at-a-glance' }, cy.spy().as('summaryReads'));
      setupApplicantOverview(path, true, 44, true, 44);
      cy.wait('@header').its('request.query').should('deep.equal', {});
      cy.wait('@details').its('request.query').should('deep.equal', {});
      cy.get('@summaryReads').should('not.have.been.called');
      cy.get('#applicant-account-heading').should('contain.text', 'Ms Synthetic EXAMPLE');
      cy.get('h2#applicant-details-heading').should('contain.text', 'Applicant details');
      cy.get('#applicant-details-heading').next('hr').should('have.id', 'applicant-details-divider');
      cy.get('#applicant-details-divider')
        .should('have.attr', 'aria-hidden', 'true')
        .and('have.class', 'custom-section-break--4px')
        .and('have.css', 'border-bottom-width', '4px')
        .and('have.css', 'border-bottom-color', 'rgb(29, 112, 184)');
      cy.get('h3.govuk-summary-card__title').should('have.length', 5);
      cy.get('#applicant-details-restriction-warning').should(
        'contain.text',
        'Applicant’s personal information should not be shared.',
      );
      cy.get('#applicant-details-heading').then(($heading) => {
        const warning = $heading[0].ownerDocument.querySelector('#applicant-details-restriction-warning')!;
        expect($heading[0].compareDocumentPosition(warning) & 4).to.be.greaterThan(0);
        expect(
          warning.compareDocumentPosition($heading[0].ownerDocument.querySelector(card('party-details'))!) & 4,
        ).to.be.greaterThan(0);
      });
      cy.contains('08 June 1982 (Age 43)');
      cy.contains('Synthetic ALIAS');
      cy.contains('applicant@example.invalid');
      cy.get(card('bank-details')).should('contain.text', '00123456');
      const sections = ['party-details', 'contact-details', 'third-party-details', 'bank-details', 'restrictions'];
      for (const section of sections)
        cy.get('#applicant-tab-' + section + '-change').should('have.attr', 'href', change + '#' + section);
      cy.injectAxe({ axeCorePath: 'node_modules/axe-core/axe.min.js' });
      cy.checkA11y();
      cy.screenshot('applicant-tab-populated');
      cy.viewport(320, 900);
      cy.document().its('documentElement.scrollWidth').should('be.lte', 320);
      cy.screenshot('applicant-tab-320px');
      cy.get('#applicant-account-heading').should('be.focused');
      cy.press(Cypress.Keyboard.Keys.TAB);
      cy.get('#applicant-account-add-note').should('be.focused');
      cy.press(Cypress.Keyboard.Keys.TAB);
      cy.contains('#applicant-account-tabs a', /^At a glance$/).should('be.focused');
      cy.press(Cypress.Keyboard.Keys.TAB);
      cy.contains('#applicant-account-tabs a', /^Applicant$/).should('be.focused');
      for (const section of sections) {
        cy.press(Cypress.Keyboard.Keys.TAB);
        cy.get('#applicant-tab-' + section + '-change').should('be.focused');
      }
      cy.intercept({ method: 'GET', pathname: root }, ok(editDetails));
      cy.press(Cypress.Keyboard.Keys.ENTER);
      cy.get('@applicantRouter')
        .its('url')
        .should('eq', change + '#restrictions');
      cy.contains('h1', 'Applicant details').should('be.visible');
      cy.get('#create_casefile_applicant_individual_restrictions h2').should('be.focused');
    },
  );

  it(
    'AC2, AC3. keeps the Bank details permission message and hides only its Change link when banking is withheld',
    { tags: buildTags() },
    () => {
      interceptDetails({ ...details, bank: undefined });
      setupApplicantOverview(path);
      cy.get(card('bank-details')).should(
        'contain.text',
        'You do not have permission to view bank details on this account',
      );
      cy.get('#applicant-tab-bank-details-change').should('not.exist');
      cy.get(card('bank-details')).find('dl').should('not.exist');
      cy.get(card('bank-details')).should('not.contain.text', 'None provided');
      cy.get('#applicant-tab-contact-details-change').should('be.visible');
      cy.contains('00123456').should('not.exist');
    },
  );

  it('AC2. distinguishes an explicit None bank choice and absent optional groups', { tags: buildTags() }, () => {
    interceptDetails({
      ...details,
      thirdParty: null,
      aliases: [],
      restricted: false,
      address: null,
      bank: { type: 'None or not applicable' },
    });
    setupApplicantOverview(path);
    cy.get(card('bank-details')).find('dt').should('have.length', 1).and('contain.text', 'Type of bank account');
    cy.get(card('bank-details')).find('dd').should('contain.text', 'None or not applicable');
    cy.get('#applicant-tab-bank-details-change').should('be.visible');
    cy.get(card('third-party-details')).should('contain.text', 'None provided');
    cy.get(card('contact-details')).should('contain.text', 'No data');
    cy.get('#applicant-details-restriction-warning').should('not.exist');
  });

  for (const restricted of [null, undefined]) {
    it('AC2. shows an unknown restriction flag (' + restricted + ') as missing, not No', { tags: buildTags() }, () => {
      interceptDetails({ ...details, restricted });
      setupApplicantOverview(path);
      cy.get(card('restrictions'))
        .find('dd')
        .first()
        .should('contain.text', 'No data')
        .invoke('text')
        .should('not.match', /^\s*No\s*$/);
      cy.get(card('restrictions')).should('not.contain.text', 'Reason for restriction');
      cy.get('#applicant-details-restriction-warning').should('not.exist');
    });
  }

  it(
    'AC2, AC6. shows organisation and Non-UK fields in place of individual-only information',
    { tags: buildTags() },
    () => {
      interceptDetails({
        ...details,
        kind: 'organisation',
        name: { organisationName: 'Synthetic authority' },
        foreignAuthorityReference: 'FOREIGN-1',
        bank: {
          type: 'Non-UK bank account',
          nameOnAccount: 'Synthetic authority',
          bic: 'SYNTHETIC',
          iban: 'SYNTHETIC-IBAN',
          paymentReference: 'PAY-1',
          bankName: 'Example bank',
          branchCode: '00123',
          accountNumber: '00012345',
        },
      });
      setupApplicantOverview(path);
      cy.get(card('party-details')).should('contain.text', 'Synthetic authority').and('contain.text', 'FOREIGN-1');
      cy.get(card('bank-details'))
        .should('contain.text', 'BIC or SWIFT code')
        .and('contain.text', 'SYNTHETIC-IBAN')
        .and('contain.text', '00012345');
      cy.get('#applicant-details-restriction-warning').should('not.exist');
      cy.get(card('third-party-details')).should('not.exist');
      cy.get(card('restrictions')).should('not.exist');
      cy.contains('Date of birth').should('not.exist');
      cy.get('h3.govuk-summary-card__title').should('have.length', 3);
    },
  );

  it('AC3, AC7. opens the allowed Change destination and returns to the Applicant tab', { tags: buildTags() }, () => {
    interceptDetails(editDetails);
    setupApplicantOverview(path);
    cy.get('#primaryNavigation').should('be.visible');
    cy.get('#applicant-tab-bank-details-change').click();
    cy.get('@applicantRouter')
      .its('url')
      .should('eq', change + '#bank-details');
    cy.contains('h1', 'Applicant details');
    cy.get('#create_casefile_applicant_individual_first_names').should('be.visible');
    cy.get('#primaryNavigation').should('not.exist');
    cy.get('#cancelApplicantDetails a').click();
    cy.get('@applicantRouter').its('url').should('eq', path);
    cy.get(card('party-details')).should('be.visible');
    cy.get('#primaryNavigation').should('be.visible');
  });

  for (const destination of [
    { url: change + '#bank-details', heading: 'Applicant details', maintenanceUnit: 44 },
    { url: change + '/permission-denied', heading: 'You do not have permission for this', maintenanceUnit: 45 },
  ]) {
    it('AC3. hides primary navigation on direct entry to ' + destination.url, { tags: buildTags() }, () => {
      interceptDetails(editDetails);
      setupApplicantOverview(destination.url, true, destination.maintenanceUnit);
      cy.contains('h1', destination.heading);
      cy.get('#primaryNavigation').should('not.exist');
    });
  }

  it(
    'AC3, AC7. renders Permission Denied with Go back to the same Applicant tab for maintenance elsewhere',
    { tags: buildTags() },
    () => {
      interceptDetails();
      setupApplicantOverview(path, true, 45);
      cy.get('#applicant-tab-contact-details-change').click();
      cy.contains('h1', 'You do not have permission for this');
      cy.get('#primaryNavigation').should('not.exist');
      cy.get('#applicant-account-change-return')
        .should('contain.text', 'Go back')
        .and('have.attr', 'href', path)
        .click();
      cy.get(card('contact-details')).should('be.visible');
      cy.get('@applicantRouter').its('url').should('eq', path);
    },
  );

  it('AC3. hides every Change action without maintenance permission', { tags: buildTags() }, () => {
    interceptDetails();
    setupApplicantOverview(path, true, null);
    cy.get(card('party-details')).should('be.visible');
    cy.get('app-cases-account-applicant-details-applicant-tab a').should('not.exist');
  });

  it(
    'AC3, AC4. keeps the tab and operation code after Change setup fails and recovers on another selection',
    { tags: buildTags() },
    () => {
      let headers = 0;
      cy.intercept({ method: 'GET', pathname: root }, ok(editDetails)).as('details');
      cy.intercept({ method: 'GET', pathname: root + '/header-summary' }, (request) => {
        headers++;
        request.reply(
          headers === 2 || headers === 3
            ? { statusCode: 503, body: { retriable: true, operation_id: 'APPLICANT-CHANGE' } }
            : ok(header),
        );
      });
      setupApplicantOverview(path);
      cy.wait('@details');
      cy.get('#applicant-tab-party-details-change').click();
      cy.contains('Error code: APPLICANT-CHANGE').should('be.visible');
      cy.get('@applicantRouter').its('url').should('eq', path);
      cy.get(card('party-details')).should('be.visible');
      cy.get('#applicant-tab-party-details-change').click();
      cy.wait('@details');
      cy.contains('h1', 'Applicant details');
      cy.get(S.field('first_names')).should('be.visible').and('have.value', 'Synthetic');
      cy.contains('Error code: APPLICANT-CHANGE').should('not.exist');
    },
  );

  it(
    'AC4. recovers a failed full-details read by returning to the tab with Header retained',
    { tags: buildTags() },
    () => {
      interceptDetails();
      let reads = 0;
      cy.intercept({ method: 'GET', pathname: root }, (request) => {
        reads++;
        request.reply(
          reads <= 2 ? { statusCode: 503, body: { retriable: true, operation_id: 'APPLICANT-DETAILS' } } : ok(details),
        );
      });
      cy.intercept(
        { method: 'GET', pathname: root + '/at-a-glance' },
        {
          body: {
            applicantAccountId: 11749,
            respondentAccountId: 11748,
            applicant: { kind: 'individual', name: details.name },
            respondent: { name: { surname: 'Respondent' }, accountNumber: 'RM0011748' },
          },
          headers: { ETag: '"v1"' },
        },
      );
      setupApplicantOverview(path);
      cy.contains('Error code: APPLICANT-DETAILS');
      cy.get('#applicant-account-heading').should('be.visible');
      cy.get('app-cases-account-applicant-details-applicant-tab button').should('not.exist');
      cy.contains('a', /^At a glance$/).click();
      cy.contains('h2', 'Respondent');
      cy.contains('a', /^Applicant$/).click();
      cy.get(card('party-details')).should('be.visible');
      cy.contains('Error code: APPLICANT-DETAILS').should('not.exist');
      cy.then(() => expect(reads).to.equal(3));
    },
  );

  it('AC1, AC4. rejects full details returned for a different party', { tags: buildTags() }, () => {
    interceptDetails({ ...details, partyId: details.partyId + 1 });
    setupApplicantOverview(path);
    cy.wait('@details');
    cy.get('#applicant-details-read-error').should('be.visible');
    cy.get('#applicant-account-heading').should('be.visible');
    cy.get(card('party-details')).should('not.exist');
    cy.get(card('bank-details')).should('not.exist');
    cy.get('app-cases-account-applicant-details-applicant-tab').should('not.contain.text', details.mainEmail);
  });

  it(
    'AC4. follows the shared terminal Permission Denied flow for a refused full-details read',
    { tags: buildTags() },
    () => {
      interceptDetails();
      cy.intercept({ method: 'GET', pathname: root }, { statusCode: 403, body: { retriable: false } });
      setupApplicantOverview(path);
      cy.get('@applicantRouter').its('url').should('eq', '/error/permission-denied');
      cy.contains('main h1', 'You do not have permission').should('be.visible');
      cy.get('app-cases-account-applicant-details-applicant-tab, #applicant-account-heading').should('not.exist');
    },
  );

  for (const detailsFirst of [true, false]) {
    it(
      'AC8. refreshes changed card values with ' + (detailsFirst ? 'details' : 'Header') + ' completing first',
      { tags: buildTags() },
      () => {
        interceptDetails(details, '"v2"');
        setupApplicantOverview(path);
        cy.get('#applicant-account-freshness-warning').should('be.visible');
        cy.intercept(
          { method: 'GET', pathname: root },
          { ...ok({ ...details, mainEmail: 'updated@example.invalid' }, '"v3"'), delay: detailsFirst ? 0 : 150 },
        ).as('newDetails');
        cy.intercept(
          { method: 'GET', pathname: root + '/header-summary' },
          { ...ok(header, '"v3"'), delay: detailsFirst ? 150 : 0 },
        ).as('newHeader');
        cy.get('#applicant-account-refresh').click();
        cy.wait(['@newDetails', '@newHeader']);
        cy.get(card('contact-details')).should('contain.text', 'updated@example.invalid');
        cy.get('#applicant-account-freshness-confirmation').should('be.visible');
        cy.get('#applicant-account-freshness-warning').should('not.exist');
      },
    );
  }

  for (const identity of ['respondentAccountId', 'applicantAccountPartyId', 'partyId'] as const) {
    for (const version of [
      { label: 'matching ETags', headerTag: '"v3"', detailsTag: '"v3"' },
      { label: 'different ETags', headerTag: '"v3"', detailsTag: '"v4"' },
      { label: 'missing Header ETag', headerTag: null, detailsTag: '"v3"' },
      { label: 'missing details ETag', headerTag: '"v3"', detailsTag: null },
    ]) {
      it(
        'AC8. clears details for a changed Header ' + identity + ' with ' + version.label,
        { tags: buildTags() },
        () => {
          interceptDetails(details, '"v2"');
          setupApplicantOverview(path);
          cy.get('#applicant-account-freshness-warning').should('be.visible');
          cy.intercept(
            { method: 'GET', pathname: root },
            {
              body: details,
              ...(version.detailsTag === null ? {} : { headers: { ETag: version.detailsTag } }),
            },
          ).as('oldAssociationDetails');
          cy.intercept(
            { method: 'GET', pathname: root + '/header-summary' },
            {
              body: { ...header, [identity]: header[identity] + 1 },
              ...(version.headerTag === null ? {} : { headers: { ETag: version.headerTag } }),
              delay: 150,
            },
          ).as('changedHeader');
          cy.get('#applicant-account-refresh').click();
          cy.wait(['@oldAssociationDetails', '@changedHeader']);
          cy.get('#applicant-details-read-error').should('be.visible');
          cy.get(card('party-details')).should('not.exist');
          cy.get(card('bank-details')).should('not.exist');
          cy.get('app-cases-account-applicant-details-applicant-tab').should('not.contain.text', details.mainEmail);
          cy.get('#applicant-account-freshness-warning').should('be.visible');
          cy.get('#applicant-account-freshness-confirmation').should('not.exist');
        },
      );
    }
  }

  it(
    'AC8. clears the previous cards before displaying a changed Header with Details held open',
    { tags: buildTags() },
    () => {
      interceptDetails(details, '"v2"');
      setupApplicantOverview(path);
      cy.get(card('party-details')).should('be.visible');
      cy.get(card('bank-details')).should('be.visible');
      let completeDetails: (() => void) | undefined;
      cy.intercept({ method: 'GET', pathname: root }, (request) => {
        return new Cypress.Promise<void>((resolve) => {
          completeDetails = () => {
            request.reply(ok(details, '"v3"'));
            resolve();
          };
        });
      }).as('heldDetails');
      cy.intercept(
        { method: 'GET', pathname: root + '/header-summary' },
        {
          body: {
            ...header,
            partyId: header.partyId + 1,
            name: { title: 'Mx', forenames: 'Current', surname: 'HEADER' },
          },
        },
      ).as('changedHeader');
      cy.get('#applicant-account-refresh').click();
      cy.wait('@changedHeader');
      cy.get('#applicant-account-heading').should('contain.text', 'Mx Current HEADER');
      cy.get('#applicant-details-read-error').should('be.visible');
      cy.get(card('party-details')).should('not.exist');
      cy.get(card('bank-details')).should('not.exist');
      cy.get('app-cases-account-applicant-details-applicant-tab').should('not.contain.text', details.mainEmail);
      cy.get('#applicant-account-refresh').should('have.attr', 'aria-disabled', 'true');
      cy.wrap(null).should(() => expect(completeDetails, 'held Details read').to.be.a('function'));
      cy.then(() => completeDetails!());
      cy.wait('@heldDetails');
      cy.get('#applicant-details-read-error').should('be.visible');
      cy.get(card('party-details')).should('not.exist');
      cy.get(card('bank-details')).should('not.exist');
      cy.get('#applicant-account-freshness-warning').should('be.visible');
      cy.get('#applicant-account-freshness-confirmation').should('not.exist');
    },
  );

  for (const release of [false, 'unresolved'] as const) {
    it('AC1. blocks Applicant direct entry with release flag ' + release, { tags: buildTags() }, () => {
      cy.intercept({ pathname: root + '/**' }, cy.spy().as('reads'));
      cy.intercept({ pathname: root }, cy.spy().as('fullReads'));
      setupApplicantOverview(path, release);
      cy.get('@applicantRouter').its('url').should('eq', '/access-denied');
      cy.get('@reads').should('not.have.been.called');
      cy.get('@fullReads').should('not.have.been.called');
    });
  }

  it('AC1. prevents any panel read when Header fails before direct entry', { tags: buildTags() }, () => {
    cy.intercept(
      { method: 'GET', pathname: root + '/header-summary' },
      { statusCode: 503, body: { retriable: true, operation_id: 'HEADER-ENTRY' } },
    );
    cy.intercept({ method: 'GET', pathname: root }, cy.spy().as('fullReads'));
    setupApplicantOverview(path);
    cy.contains('Error code: HEADER-ENTRY');
    cy.get('#applicant-account-heading').should('not.exist');
    cy.get('@fullReads').should('not.have.been.called');
    cy.intercept({ method: 'GET', pathname: root + '/header-summary' }, ok(header));
    cy.intercept({ method: 'GET', pathname: root }, ok(details));
    cy.get<Router>('@applicantRouter').then((router) => router.navigateByUrl(path));
    cy.get(card('party-details')).should('be.visible');
  });
});
