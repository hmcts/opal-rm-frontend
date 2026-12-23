import { creditorEditorDetails, interceptCountries } from './minor-creditor-change.setup';
import type { Router } from '@angular/router';
import { MinorCreditorAccountDetailsSelectors as S } from '../../../shared/selectors/minor-creditor-account-details.selectors';
import { setupMinorCreditorOverview } from './minor-creditor-overview.setup';
import { MINOR_CREDITOR_ACCOUNT_ROUTE } from 'src/app/flows/cases/cases-account/routing/cases-account-details-root.constant';
import {
  MINOR_CREDITOR_ACCOUNT_HEADER_MOCK as header,
  MINOR_CREDITOR_ACCOUNT_AT_A_GLANCE_MOCK as summary,
} from 'src/app/flows/cases/services/opal-maintenance-service/mocks/opal-maintenance-minor-creditor-account.mock';
import { MINOR_CREDITOR_ACCOUNT_DETAILS_MOCK as details } from 'src/app/flows/cases/services/opal-maintenance-service/mocks/opal-maintenance-minor-creditor-details.mock';
import { MINOR_CREDITOR_ACCOUNT_BANK_STATES_MOCK as banks } from 'src/app/flows/cases/services/opal-maintenance-service/mocks/opal-maintenance-minor-creditor-bank.mock';
import type { MinorCreditorAccountDetails } from 'src/app/flows/cases/services/opal-maintenance-service/interfaces/opal-maintenance-minor-creditor-details.interface';

const buildTags = () => ['@JIRA-STORY:PO-11762', '@JIRA-EPIC:PO-6507', '@JIRA-LABEL:release-1c-rm-account-details'];
const base = MINOR_CREDITOR_ACCOUNT_ROUTE + '/' + header.creditorAccountId;
const overview = base + '/details';
const path = overview + '#creditor';
const change = base + '/creditor/change';
const root = '/opal-maintenance-service/minor-creditor-accounts/' + header.creditorAccountId;
const ok = (body: object, etag = '"v1"') => ({ body, headers: { ETag: etag } });
const route = () => cy.get('@minorCreditorRouter').its('url');
const field = (label: string) => cy.contains(S.creditorCard + ' dt', label).siblings('dd');

function interceptDetails(body: MinorCreditorAccountDetails = details, etag = '"v1"', accountHeader = header) {
  cy.intercept({ method: 'GET', pathname: root + '/header-summary' }, ok(accountHeader)).as('header');
  cy.intercept({ method: 'GET', pathname: root }, ok(body, etag)).as('details');
  cy.intercept({ method: 'GET', pathname: root + '/at-a-glance' }, ok(summary)).as('summary');
}

function expectEditor() {
  cy.wait('@details');
  cy.get(S.field('first_names')).should('be.visible').and('have.value', 'Synthetic');
  cy.get('#primaryNavigation').should('not.exist');
}

describe('PO-11762 Minor Creditor tab', () => {
  it(
    'AC1, AC2, AC5. opens one combined card with one path ID, the shared divider and ordered headings',
    { tags: buildTags() },
    () => {
      interceptDetails();
      cy.intercept({ method: 'GET', pathname: root + '/at-a-glance' }, cy.spy().as('summaryReads'));
      setupMinorCreditorOverview(path);
      cy.wait('@header').its('request.query').should('deep.equal', {});
      cy.wait('@details').its('request.query').should('deep.equal', {});
      cy.get('@summaryReads').should('not.have.been.called');
      cy.get(S.accountHeading).should('contain.text', 'Ms Synthetic EXAMPLE');
      cy.get('h2' + S.creditorHeading).should('contain.text', 'Creditor details');
      cy.get(S.creditorDivider)
        .should('have.class', 'custom-section-break--4px')
        .and('have.css', 'border-bottom-width', '4px')
        .and('have.css', 'border-bottom-color', 'rgb(29, 112, 184)');
      cy.get('h3.govuk-summary-card__title').should('have.length', 1).and('contain.text', 'Minor creditor details');
      cy.get(S.creditorCard).find('a').should('have.length', 1).and('have.attr', 'href', change);
      field('Name').should('contain.text', 'Ms Synthetic EXAMPLE');
      field('Address').should('contain.text', 'Poland');
      field('Account number').should('contain.text', '00001234');
      cy.get(S.creditorCard).find('button, input').should('not.exist');
      cy.injectAxe({ axeCorePath: 'node_modules/axe-core/axe.min.js' });
      cy.checkA11y();
      cy.screenshot('creditor-tab-uk');
      cy.viewport(320, 900);
      cy.document().its('documentElement.scrollWidth').should('be.lte', 320);
      cy.screenshot('creditor-tab-320px');
    },
  );

  it(
    'AC5, AC6. reaches Change with native Tab and Enter, hides primary navigation and returns with Cancel',
    { tags: buildTags() },
    () => {
      interceptDetails(creditorEditorDetails);
      interceptCountries();
      setupMinorCreditorOverview(path, true, 44, true, undefined, 44);
      cy.get(S.creditorCard).should('be.visible');
      cy.get(S.accountHeading).should('be.focused');
      cy.press(Cypress.Keyboard.Keys.TAB);
      cy.get(S.addNote).should('be.focused');
      cy.press(Cypress.Keyboard.Keys.TAB);
      cy.contains(S.tabs + ' a', /^At a glance$/).should('be.focused');
      cy.press(Cypress.Keyboard.Keys.TAB);
      cy.contains(S.tabs + ' a', /^Creditor$/).should('be.focused');
      cy.press(Cypress.Keyboard.Keys.TAB);
      cy.get(S.creditorChange).should('be.focused');
      cy.press(Cypress.Keyboard.Keys.ENTER);
      expectEditor();
      cy.get(S.editCancel).should('contain.text', 'Cancel').click();
      route().should('eq', path);
      cy.get(S.creditorCard).should('be.visible');
      cy.get('#primaryNavigation').should('be.visible');
    },
  );

  for (const state of ['withheldUk', 'withheldNonUk'] as const) {
    it('AC2, AC3. retains identity, address and bank type when banking is ' + state, { tags: buildTags() }, () => {
      interceptDetails({ ...details, bank: banks[state] });
      setupMinorCreditorOverview(path);
      cy.get(S.creditorCard).find('dt').should('have.length', 3);
      field('Name').should('contain.text', 'Ms Synthetic EXAMPLE');
      field('Address').should('contain.text', 'Poland');
      field('Type of bank account').should('contain.text', banks[state].type);
      cy.get(S.bankPermission)
        .invoke('text')
        .should((text) =>
          expect(text.trim()).to.equal('You do not have permission to view bank details on this account'),
        );
      cy.get(S.bankPermission).then(($message) => {
        const list = $message[0].closest(S.creditorCard)!.querySelector('dl')!;
        expect(list.compareDocumentPosition($message[0]) & 4).to.be.greaterThan(0);
      });
      cy.get(S.creditorCard).should('not.contain.text', details.bank.details!.accountNumber);
      cy.get(S.creditorChange).should('have.attr', 'href', change);
      cy.screenshot('creditor-tab-' + state);
    });
  }

  for (const identifiers of [
    { bic: 'SYNTHETIC-BIC', iban: null },
    { bic: null, iban: 'SYNTHETIC-IBAN' },
    { bic: 'SYNTHETIC-BIC', iban: 'SYNTHETIC-IBAN' },
  ]) {
    it(
      'AC2. shows Non-UK identifiers and suppresses fallback rows: ' + JSON.stringify(identifiers),
      { tags: buildTags() },
      () => {
        interceptDetails({ ...details, bank: { ...banks.nonUk, details: { ...banks.nonUk.details, ...identifiers } } });
        setupMinorCreditorOverview(path);
        cy.get(S.creditorCard)
          .find('dt')
          .then(($terms) =>
            expect([...$terms].map((term) => term.textContent?.trim())).to.deep.equal([
              'Name',
              'Address',
              'Type of bank account',
              'Name on account',
              'BIC or SWIFT code',
              'IBAN',
              'Payment reference',
            ]),
          );
        cy.get(S.creditorCard).should('not.contain.text', banks.nonUk.details!.bankName);
      },
    );
  }

  it('AC2. shows Non-UK fallback rows after identifier dashes and Payment reference', { tags: buildTags() }, () => {
    interceptDetails({
      ...details,
      bank: { ...banks.nonUk, details: { ...banks.nonUk.details, bic: null, iban: null, branchCode: null } },
    });
    setupMinorCreditorOverview(path);
    field('BIC or SWIFT code').should('contain.text', 'No data');
    field('IBAN').should('contain.text', 'No data');
    field('Bank name').should('contain.text', 'Synthetic fallback bank');
    field('Branch code or sort code').should('contain.text', 'No data');
    cy.get(S.creditorCard)
      .find('dt')
      .then(($terms) =>
        expect([...$terms].map((term) => term.textContent?.trim())).to.deep.equal([
          'Name',
          'Address',
          'Type of bank account',
          'Name on account',
          'BIC or SWIFT code',
          'IBAN',
          'Payment reference',
          'Bank name',
          'Branch code or sort code',
          'Account number',
        ]),
      );
  });

  it(
    'AC2, AC4. shows an organisation with optional empty fields and explicit None without a permission message',
    { tags: buildTags() },
    () => {
      interceptDetails({
        ...details,
        kind: 'organisation',
        name: { organisationName: 'Synthetic organisation' },
        address: null,
        bank: banks.none,
      });
      setupMinorCreditorOverview(path);
      field('Name').should('contain.text', 'Synthetic organisation');
      field('Address').should('contain.text', 'No data');
      cy.get(S.creditorCard).find('dt').should('have.length', 3);
      field('Type of bank account').should('contain.text', 'None or not applicable');
      cy.get(S.bankPermission).should('not.exist');
    },
  );

  for (const partyId of [null, undefined]) {
    it('AC3, AC4. keeps a legacy Header usable without party ' + String(partyId), { tags: buildTags() }, () => {
      interceptDetails(details, '"v1"', { ...header, partyId });
      cy.intercept({ method: 'GET', pathname: root }, cy.spy().as('fullReads'));
      setupMinorCreditorOverview(path, true, 44, true, undefined, 44);
      cy.get(S.accountHeading).should('contain.text', 'Synthetic EXAMPLE');
      cy.get(S.creditorError).should('contain.text', 'There was a problem');
      cy.get(S.creditorCard).should('not.exist');
      cy.get('@fullReads').should('not.have.been.called');
      cy.contains(S.tabs + ' a', /^At a glance$/).click();
      cy.wait('@summary');
      cy.get(S.linkedRespondent).should('be.visible');
      cy.get(S.addNote).should('be.visible');
    });
  }

  it(
    'AC3. hides Change without maintenance permission while retaining the whole read-only card',
    { tags: buildTags() },
    () => {
      interceptDetails();
      setupMinorCreditorOverview(path, true, null);
      cy.get(S.creditorCard).should('be.visible');
      cy.get(S.creditorChange).should('not.exist');
      cy.get(S.addNote).should('not.exist');
      cy.get(S.creditorCard).find('a, button, input').should('not.exist');
    },
  );

  it(
    'AC3, AC6. opens the real action denial for maintenance elsewhere and goes back to the same tab',
    { tags: buildTags() },
    () => {
      interceptDetails();
      setupMinorCreditorOverview(path, true, 45);
      cy.get(S.creditorChange)
        .should('have.attr', 'href', change + '/permission-denied')
        .click();
      cy.contains('h1', 'You do not have permission for this');
      cy.get('#primaryNavigation').should('not.exist');
      cy.get(S.changeReturn).should('contain.text', 'Go back').and('have.attr', 'href', path).click();
      cy.get(S.creditorCard).should('be.visible');
      route().should('eq', path);
    },
  );

  for (const destination of [
    { url: change, heading: 'Minor creditor details' },
    { url: change + '/permission-denied', heading: 'You do not have permission for this' },
  ]) {
    it('AC3, AC6. hides primary navigation on direct entry to ' + destination.url, { tags: buildTags() }, () => {
      interceptDetails(creditorEditorDetails);
      interceptCountries();
      setupMinorCreditorOverview(destination.url);
      cy.contains('h1', destination.heading);
      cy.get('#primaryNavigation').should('not.exist');
      if (destination.url === change) expectEditor();
      else cy.get(S.changeReturn).should('have.attr', 'href', path);
    });
  }

  for (const release of [false, 'unresolved'] as const) {
    it('AC1. blocks Creditor direct entry when the release flag is ' + release, { tags: buildTags() }, () => {
      cy.intercept({ method: 'GET', pathname: root + '/**' }, cy.spy().as('headerReads'));
      cy.intercept({ method: 'GET', pathname: root }, cy.spy().as('fullReads'));
      setupMinorCreditorOverview(path, release);
      route().should('eq', '/access-denied');
      cy.get('@headerReads').should('not.have.been.called');
      cy.get('@fullReads').should('not.have.been.called');
    });
  }

  it(
    'AC1, AC3. denies the whole account without Search and View Accounts before reading banking',
    { tags: buildTags() },
    () => {
      cy.intercept({ method: 'GET', pathname: root + '/**' }, cy.spy().as('headerReads'));
      cy.intercept({ method: 'GET', pathname: root }, cy.spy().as('fullReads'));
      setupMinorCreditorOverview(path, true, 44, false);
      route().should('eq', '/error/permission-denied');
      cy.get('@headerReads').should('not.have.been.called');
      cy.get('@fullReads').should('not.have.been.called');
    },
  );

  it('AC1, AC4. requires Header success on direct entry before issuing any Creditor GET', { tags: buildTags() }, () => {
    cy.intercept(
      { method: 'GET', pathname: root + '/header-summary' },
      { statusCode: 503, body: { retriable: true, operation_id: 'CREDITOR-HEADER' } },
    );
    cy.intercept({ method: 'GET', pathname: root }, cy.spy().as('fullReads'));
    setupMinorCreditorOverview(path);
    cy.contains('Error code: CREDITOR-HEADER');
    cy.get(S.accountHeading).should('not.exist');
    cy.get('@fullReads').should('not.have.been.called');
    interceptDetails();
    cy.get<Router>('@minorCreditorRouter').then((router) => router.navigateByUrl(path));
    cy.get(S.creditorCard).should('be.visible');
  });

  it('AC4. recovers a failed details read by tab re-entry without a standalone Retry', { tags: buildTags() }, () => {
    interceptDetails();
    let reads = 0;
    cy.intercept({ method: 'GET', pathname: root }, (request) =>
      request.reply(
        ++reads <= 2 ? { statusCode: 503, body: { retriable: true, operation_id: 'CREDITOR-DETAILS' } } : ok(details),
      ),
    );
    setupMinorCreditorOverview(path);
    cy.contains('Error code: CREDITOR-DETAILS');
    cy.get(S.creditorCard).should('not.exist');
    cy.get(S.creditorError).find('button, a').should('not.exist');
    cy.contains(S.tabs + ' a', /^At a glance$/).click();
    cy.wait('@summary');
    cy.contains(S.tabs + ' a', /^Creditor$/).click();
    cy.get(S.creditorCard).should('be.visible');
    cy.get('@header.all').should('have.length', 1);
  });

  it(
    'AC3, AC4. retains the card and operation code after failed Change setup and recovers on reselection',
    { tags: buildTags() },
    () => {
      interceptDetails(creditorEditorDetails);
      interceptCountries();
      let reads = 0;
      cy.intercept({ method: 'GET', pathname: root + '/header-summary' }, (request) =>
        request.reply(
          ++reads === 2 || reads === 3
            ? { statusCode: 503, body: { retriable: true, operation_id: 'CREDITOR-CHANGE' } }
            : ok(header),
        ),
      );
      setupMinorCreditorOverview(path);
      cy.wait('@details');
      cy.get(S.creditorChange).click();
      cy.contains('Error code: CREDITOR-CHANGE');
      route().should('eq', path);
      cy.get(S.creditorCard).should('be.visible');
      cy.get(S.creditorChange).click();
      expectEditor();
      cy.get('body').should('not.contain.text', 'CREDITOR-CHANGE');
      cy.get('@details.all').should('have.length', 2);
    },
  );

  it(
    'AC7. refreshes the actual payout and banking data and confirms only a consistent pair',
    { tags: buildTags() },
    () => {
      interceptDetails(details, '"v2"');
      setupMinorCreditorOverview(path);
      cy.get(S.freshnessWarning).should('be.visible');
      cy.intercept(
        { method: 'GET', pathname: root + '/header-summary' },
        ok({ ...header, awaitingPayout: 125.5 }, '"v3"'),
      );
      cy.intercept({ method: 'GET', pathname: root }, ok({ ...details, bank: banks.nonUk }, '"v3"'));
      cy.get(S.freshnessWarning).should('be.focused');
      cy.press(Cypress.Keyboard.Keys.TAB);
      cy.get(S.refresh).should('be.focused');
      cy.press(Cypress.Keyboard.Keys.ENTER);
      cy.get(S.payout).should('contain.text', '£125.50');
      field('IBAN').should('contain.text', 'SYNTHETIC-IBAN');
      cy.get(S.freshnessConfirmation).should('contain.text', 'Information is up to date');
      cy.get(S.freshnessWarning).should('not.exist');
    },
  );

  it('AC4, AC7. re-reads Creditor after a failed Header Refresh, retaining its warning', { tags: buildTags() }, () => {
    interceptDetails(details, '"v2"');
    setupMinorCreditorOverview(path);
    cy.get(S.creditorCard).should('be.visible');
    cy.intercept(
      { method: 'GET', pathname: root + '/header-summary' },
      { statusCode: 503, body: { retriable: true, operation_id: 'CREDITOR-REFRESH' } },
    );
    cy.get(S.refresh).click();
    cy.contains('Error code: CREDITOR-REFRESH');
    cy.contains(S.tabs + ' a', /^At a glance$/).click();
    cy.wait('@summary');
    cy.contains(S.tabs + ' a', /^Creditor$/).click();
    cy.get(S.creditorCard).should('be.visible');
    cy.get('@details.all').should('have.length', 3);
    cy.get(S.freshnessWarning).should('be.visible');
  });

  it(
    'AC7. removes personal and bank rows as soon as a changed-party Header arrives while Details is pending',
    { tags: buildTags() },
    () => {
      interceptDetails(details, '"v2"');
      setupMinorCreditorOverview(path);
      cy.get(S.creditorCard).should('be.visible');
      let completeDetails: (() => void) | undefined;
      cy.intercept(
        { method: 'GET', pathname: root },
        (request) =>
          new Cypress.Promise<void>((resolve) => {
            completeDetails = () => {
              request.reply(ok(details, '"v3"'));
              resolve();
            };
          }),
      ).as('heldDetails');
      cy.intercept(
        { method: 'GET', pathname: root + '/header-summary' },
        { body: { ...header, partyId: header.partyId! + 1, name: { forenames: 'Current', surname: 'Header' } } },
      ).as('changedHeader');
      cy.get(S.refresh).click();
      cy.wait('@changedHeader');
      cy.get(S.accountHeading).should('contain.text', 'Current HEADER');
      cy.get(S.creditorCard).should('not.exist');
      cy.get(S.creditorError).should('be.visible');
      cy.wrap(null).should(() => expect(completeDetails).to.be.a('function'));
      cy.then(() => completeDetails!());
      cy.wait('@heldDetails');
      cy.get(S.creditorCard).should('not.exist');
      cy.get(S.freshnessWarning).should('be.visible');
      cy.get(S.freshnessConfirmation).should('not.exist');
    },
  );

  it(
    'AC2, AC4. rejects a response with a different party before displaying its bank data',
    { tags: buildTags() },
    () => {
      interceptDetails({ ...details, partyId: details.partyId + 1 });
      setupMinorCreditorOverview(path);
      cy.get(S.creditorError).should('be.visible');
      cy.get(S.creditorCard).should('not.exist');
      cy.get('body').should('not.contain.text', details.bank.details!.accountNumber);
    },
  );
  it(
    'AC4, AC5. announces a slow Creditor read below the mounted tabs and resumes it once after rejected navigation',
    { tags: buildTags() },
    () => {
      interceptDetails();
      let fullReads = 0;
      let finishAbandoned: (() => void) | undefined;
      cy.intercept({ method: 'GET', pathname: root }, (request) => {
        fullReads++;
        if (fullReads > 1) {
          request.reply(ok(details, '"v2"'));
          return;
        }
        return new Cypress.Promise<void>((resolve) => {
          finishAbandoned = () => {
            request.reply({ statusCode: 403, body: { retriable: false } });
            resolve();
          };
        });
      });
      setupMinorCreditorOverview(path);
      cy.contains('p', 'Loading account details').should('be.visible');
      cy.contains('p', 'Loading account details').should(($loading) => {
        const tabs = $loading[0].ownerDocument.querySelector(S.tabs)!;
        expect($loading[0].getBoundingClientRect().top).to.be.at.least(tabs.getBoundingClientRect().bottom);
      });
      cy.get(S.creditorCard).should('not.exist');
      cy.get(S.accountHeading).should('be.focused');
      cy.get<Router>('@minorCreditorRouter').then((router) => {
        router.resetConfig([...router.config, { path: 'blocked', canActivate: [() => false], children: [] }]);
        return router.navigateByUrl('/blocked');
      });
      route().should('eq', path);
      cy.get(S.creditorCard).should('be.visible');
      cy.get(S.freshnessWarning).should('be.focused');
      cy.press(Cypress.Keyboard.Keys.TAB);
      cy.get(S.refresh).should('be.focused');
      cy.contains('p', 'Loading account details').should('not.exist');
      cy.then(() => {
        expect(fullReads).to.equal(2);
        finishAbandoned!();
      });
      route().should('eq', path);
      cy.get(S.creditorCard).should('be.visible');
    },
  );

  it(
    'AC2, AC4. treats a missing bank type as a contract error rather than None or withheld banking',
    { tags: buildTags() },
    () => {
      interceptDetails();
      cy.intercept({ method: 'GET', pathname: root }, ok({ ...details, bank: {} }));
      setupMinorCreditorOverview(path);
      cy.get(S.creditorError).should('be.visible');
      cy.get(S.creditorCard).should('not.exist');
      cy.get(S.bankPermission).should('not.exist');
    },
  );

  it(
    'AC2, AC4. replaces reused-account personal and banking details before showing the new party',
    { tags: buildTags() },
    () => {
      interceptDetails();
      setupMinorCreditorOverview(path);
      field('Account number').should('contain.text', '00001234');
      const nextParty = header.partyId! + 1;
      cy.intercept(
        { method: 'GET', pathname: root + '/header-summary' },
        ok({ ...header, name: { surname: 'Second' }, partyId: nextParty }, '"v2"'),
      ).as('nextHeader');
      let finishDetails: (() => void) | undefined;
      cy.intercept(
        { method: 'GET', pathname: root },
        (request) =>
          new Cypress.Promise<void>((resolve) => {
            finishDetails = () => {
              request.reply(
                ok({ ...details, name: { surname: 'Second' }, partyId: nextParty, bank: banks.withheldUk }, '"v2"'),
              );
              resolve();
            };
          }),
      ).as('nextDetails');
      cy.get<Router>('@minorCreditorRouter').then((router) => router.navigateByUrl(overview + ';view=next#creditor'));
      cy.wait('@nextHeader');
      cy.get(S.accountHeading).should('contain.text', 'SECOND');
      cy.get(S.creditorCard).should('not.exist');
      cy.get('body').should('not.contain.text', '00001234');
      cy.contains('p', 'Loading account details').should('be.visible');
      cy.wrap(null).should(() => expect(finishDetails).to.be.a('function'));
      cy.then(() => finishDetails!());
      cy.wait('@nextDetails');
      field('Name').should('contain.text', 'SECOND').and('not.contain.text', 'EXAMPLE');
      cy.get(S.bankPermission).should('be.visible');
      cy.get(S.creditorCard).should('not.contain.text', '00001234');
      cy.get('@nextDetails.all').should('have.length', 1);
    },
  );

  for (const denied of [false, true]) {
    it(
      'AC3, AC6. returns to the current account after reusing ' + (denied ? 'Go back' : 'Cancel'),
      { tags: buildTags() },
      () => {
        interceptDetails(creditorEditorDetails);
        interceptCountries();
        const suffix = '/creditor/change' + (denied ? '/permission-denied' : '');
        setupMinorCreditorOverview(base + suffix, true, denied ? 45 : 44);
        if (denied) cy.get(S.changeReturn).should('have.attr', 'href', path);
        else expectEditor();
        const nextBase = base.replace('11751', '11752');
        cy.intercept(
          { method: 'GET', pathname: root.replace('11751', '11752') + '/header-summary' },
          ok({ ...header, creditorAccountId: 11752 }),
        ).as('nextAccountHeader');
        cy.intercept(
          { method: 'GET', pathname: root.replace('11751', '11752') },
          ok({ ...creditorEditorDetails, creditorAccountId: 11752, name: { forenames: 'Next', surname: 'Example' } }),
        );
        cy.get<Router>('@minorCreditorRouter').then((router) => router.navigateByUrl(nextBase + suffix));
        route().should('eq', nextBase + suffix);
        if (denied)
          cy.get(S.changeReturn)
            .should('have.attr', 'href', nextBase + '/details#creditor')
            .click();
        else {
          cy.get(S.field('first_names')).should('have.value', 'Next');
          cy.get(S.editCancel).click();
        }
        route().should('eq', nextBase + '/details#creditor');
        cy.get(S.creditorCard).should('be.visible');
      },
    );
  }

  it('AC5. keeps user focus when a slow Creditor read later raises the Refresh warning', { tags: buildTags() }, () => {
    interceptDetails();
    let finishDetails: (() => void) | undefined;
    cy.intercept(
      { method: 'GET', pathname: root },
      (request) =>
        new Cypress.Promise<void>((resolve) => {
          finishDetails = () => {
            request.reply(ok(details, '"v2"'));
            resolve();
          };
        }),
    );
    setupMinorCreditorOverview(path, true, 44, true, undefined, 44);
    cy.get(S.accountHeading).should('be.focused');
    cy.press(Cypress.Keyboard.Keys.TAB);
    cy.get(S.addNote).should('be.focused');
    cy.wrap(null).should(() => expect(finishDetails).to.be.a('function'));
    cy.then(() => finishDetails!());
    cy.get(S.freshnessWarning).should('be.visible');
    cy.get(S.addNote).should('be.focused');
  });

  for (const outcome of ['failed', 'unversioned']) {
    it(
      'AC4, AC7. removes the previous confirmation when a new Creditor read is ' + outcome,
      { tags: buildTags() },
      () => {
        interceptDetails();
        cy.intercept({ method: 'GET', pathname: root + '/at-a-glance' }, ok(summary, '"v2"'));
        setupMinorCreditorOverview(overview);
        cy.get(S.freshnessWarning).should('be.visible');
        cy.intercept({ method: 'GET', pathname: root + '/header-summary' }, ok(header, '"v3"'));
        cy.intercept({ method: 'GET', pathname: root + '/at-a-glance' }, ok(summary, '"v3"'));
        cy.get(S.refresh).click();
        cy.get(S.freshnessConfirmation).should('be.visible');
        cy.intercept(
          { method: 'GET', pathname: root },
          outcome === 'failed'
            ? ok({ ...details, partyId: details.partyId + 1 }, '"v3"')
            : { body: { ...details, bank: banks.nonUk } },
        ).as('newRead');
        cy.contains(S.tabs + ' a', /^Creditor$/).click();
        cy.wait('@newRead');
        if (outcome === 'failed') cy.get(S.creditorError).should('be.visible');
        else field('IBAN').should('contain.text', 'SYNTHETIC-IBAN');
        cy.get(S.freshnessConfirmation).should('not.exist');
      },
    );
  }

  it(
    'AC4, AC7. retains the failure after a cancelled recovery Refresh and allows another Refresh',
    { tags: buildTags() },
    () => {
      interceptDetails();
      cy.intercept({ method: 'GET', pathname: root + '/at-a-glance' }, ok(summary, '"v2"'));
      setupMinorCreditorOverview(overview);
      cy.get(S.freshnessWarning).should('be.visible');
      cy.intercept({ method: 'GET', pathname: root }, ok({}));
      cy.contains(S.tabs + ' a', /^Creditor$/).click();
      cy.get(S.creditorError).should('be.visible');
      let finishAbandoned: (() => void) | undefined;
      cy.intercept(
        { method: 'GET', pathname: root },
        (request) =>
          new Cypress.Promise<void>((resolve) => {
            finishAbandoned = () => {
              request.reply({ statusCode: 403, body: { retriable: false } });
              resolve();
            };
          }),
      );
      cy.get(S.refresh).click();
      cy.wrap(null).should(() => expect(finishAbandoned).to.be.a('function'));
      cy.get<Router>('@minorCreditorRouter').then((router) => {
        router.resetConfig([...router.config, { path: 'blocked', canActivate: [() => false], children: [] }]);
        return router.navigateByUrl('/blocked');
      });
      route().should('eq', path);
      cy.get(S.creditorError).should('be.visible');
      cy.get(S.refresh).should('be.visible').and('not.have.attr', 'aria-disabled');
      cy.contains('p', 'Loading account details').should('not.exist');
      cy.then(() => finishAbandoned!());
      cy.intercept({ method: 'GET', pathname: root + '/header-summary' }, ok(header, '"v3"'));
      cy.intercept({ method: 'GET', pathname: root }, ok({ ...details, bank: banks.nonUk }, '"v3"'));
      cy.get(S.refresh).click();
      field('IBAN').should('contain.text', 'SYNTHETIC-IBAN');
      cy.get(S.creditorError).should('not.exist');
      cy.get(S.freshnessConfirmation).should('be.visible');
      route().should('eq', path);
    },
  );

  it('AC4, AC7. preserves an API operation code when Refresh also changes the party', { tags: buildTags() }, () => {
    interceptDetails(details, '"v2"');
    setupMinorCreditorOverview(path);
    cy.get(S.freshnessWarning).should('be.visible');
    cy.intercept(
      { method: 'GET', pathname: root + '/header-summary' },
      ok({ ...header, name: { surname: 'Second' }, partyId: header.partyId! + 1 }, '"v3"'),
    ).as('replacementHeader');
    cy.intercept(
      { method: 'GET', pathname: root },
      { statusCode: 503, body: { retriable: true, operation_id: 'DETAILS-UNAVAILABLE' } },
    ).as('failedDetails');
    cy.get(S.refresh).click();
    cy.wait(['@replacementHeader', '@failedDetails', '@failedDetails']);
    cy.get(S.creditorError).should('be.visible').and('contain.text', 'Error code: DETAILS-UNAVAILABLE');
    cy.get(S.creditorCard).should('not.exist');
    cy.get(S.freshnessWarning).should('be.visible');
    cy.get(S.freshnessConfirmation).should('not.exist');
  });

  for (const detailsFirst of [true, false]) {
    it(
      'AC2, AC7. accepts a matching replacement party in one Refresh, Details first: ' + detailsFirst,
      { tags: buildTags() },
      () => {
        interceptDetails(details, '"v2"');
        setupMinorCreditorOverview(path);
        field('Account number').should('contain.text', '00001234');
        const replacement = {
          ...header,
          partyId: header.partyId! + 1,
          name: { surname: 'Replacement' },
          awaitingPayout: 125.5,
        };
        let finishHeader: (() => void) | undefined;
        let finishDetails: (() => void) | undefined;
        cy.intercept(
          { method: 'GET', pathname: root + '/header-summary' },
          (request) =>
            new Cypress.Promise<void>((resolve) => {
              finishHeader = () => {
                request.reply(ok(replacement, '"v3"'));
                resolve();
              };
            }),
        ).as('replacementHeader');
        cy.intercept(
          { method: 'GET', pathname: root },
          (request) =>
            new Cypress.Promise<void>((resolve) => {
              finishDetails = () => {
                request.reply(
                  ok({ ...details, partyId: replacement.partyId, name: replacement.name, bank: banks.nonUk }, '"v3"'),
                );
                resolve();
              };
            }),
        ).as('replacementDetails');
        cy.get(S.refresh).click();
        cy.wrap(null).should(() => {
          expect(finishHeader).to.be.a('function');
          expect(finishDetails).to.be.a('function');
        });
        cy.then(() => (detailsFirst ? finishDetails!() : finishHeader!()));
        cy.wait(detailsFirst ? '@replacementDetails' : '@replacementHeader');
        if (detailsFirst) {
          cy.get(S.accountHeading).should('contain.text', 'EXAMPLE');
          cy.get(S.creditorCard).should('not.contain.text', 'REPLACEMENT');
        } else {
          cy.get(S.accountHeading).should('contain.text', 'REPLACEMENT');
          cy.get(S.creditorCard).should('not.exist');
          cy.get('body').should('not.contain.text', '00001234');
        }
        cy.then(() => (detailsFirst ? finishHeader!() : finishDetails!()));
        cy.wait(detailsFirst ? '@replacementHeader' : '@replacementDetails');
        cy.get(S.accountHeading).should('contain.text', 'REPLACEMENT');
        field('Name').should('contain.text', 'REPLACEMENT');
        field('IBAN').should('contain.text', 'SYNTHETIC-IBAN');
        cy.get(S.payout).should('contain.text', '£125.50');
        cy.get(S.creditorCard).should('not.contain.text', '00001234');
        cy.get(S.creditorError).should('not.exist');
        cy.get(S.freshnessWarning).should('not.exist');
        cy.get(S.freshnessConfirmation).should('be.visible');
      },
    );
  }

  it(
    'AC3, AC4, AC5. restores keyboard focus to Change after its setup fails and allows reselection',
    { tags: buildTags() },
    () => {
      interceptDetails(creditorEditorDetails);
      interceptCountries();
      let reads = 0;
      cy.intercept({ method: 'GET', pathname: root + '/header-summary' }, (request) =>
        request.reply(
          ++reads === 2 || reads === 3
            ? { statusCode: 503, body: { retriable: true, operation_id: 'CREDITOR-KEYBOARD-CHANGE' } }
            : ok(header),
        ),
      );
      setupMinorCreditorOverview(path, true, 44, true, undefined, 44);
      cy.wait('@details');
      cy.get(S.creditorCard).should('be.visible');
      cy.get(S.accountHeading).should('be.focused');
      for (let step = 0; step < 4; step++) cy.press(Cypress.Keyboard.Keys.TAB);
      cy.get(S.creditorChange).should('be.focused');
      cy.press(Cypress.Keyboard.Keys.ENTER);
      cy.contains('Error code: CREDITOR-KEYBOARD-CHANGE');
      route().should('eq', path);
      cy.get(S.creditorChange).should('be.visible').and('be.focused');
      cy.press(Cypress.Keyboard.Keys.ENTER);
      expectEditor();
      cy.get('body').should('not.contain.text', 'CREDITOR-KEYBOARD-CHANGE');
      cy.get('@details.all').should('have.length', 2);
    },
  );
});
