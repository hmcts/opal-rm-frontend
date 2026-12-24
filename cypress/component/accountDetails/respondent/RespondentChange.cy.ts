import { UNSAVED_CHANGES_WARNING } from '../../../shared/constants/create-casefile-test-copy.constant';
import { RespondentAccountDetailsSelectors as S } from '../../../shared/selectors/respondent-account-details.selectors';
import { pressDashboardEnter } from '../../../support/utils/press-dashboard-enter';
import type { Router } from '@angular/router';
import { RESPONDENT_EDIT_PARTY_MOCK as party } from 'src/app/flows/services/opal-maintenance-service/mocks/opal-maintenance-respondent-edit.mock';
import {
  RESPONDENT_ACCOUNT_HEADER_MOCK as header,
  RESPONDENT_ACCOUNT_AT_A_GLANCE_MOCK as summary,
} from 'src/app/flows/services/opal-maintenance-service/mocks/opal-maintenance-respondent-account.mock';
import {
  accountPath,
  detailsPath,
  interceptAccountRead,
  setupRespondentOverview,
} from './setup/respondent-overview.setup';
import { respondentChangeCountries } from './mocks/respondent-change.mock';

const buildTags = (): string[] => [
  '@JIRA-STORY:PO-11763',
  '@JIRA-EPIC:PO-6507',
  '@JIRA-LABEL:release-1c-rm-account-details',
];
const editor = accountPath + '/respondent/change';
const partyUrl = `/opal-maintenance-service/respondent-accounts/${header.respondentAccountId}/respondent-account-party`;
const field = (name: string) => '#create_casefile_respondent_details_' + name;

describe('PO-11763 Change Respondent details', () => {
  beforeEach(() => {
    interceptAccountRead('header-summary', { body: header, headers: { ETag: '"original"' } });
    interceptAccountRead('at-a-glance', { body: summary, headers: { ETag: '"original"' } });
    cy.intercept('GET', '/opal-maintenance-service/countries*', { body: respondentChangeCountries });
    cy.intercept('GET', partyUrl, { body: party, headers: { ETag: '"original"' } }).as('editParty');
  });

  function open(fragment = 'party-details') {
    setupRespondentOverview(editor + '#' + fragment, true, { view: true, maintenance: 'owning' });
    cy.get(field('first_names')).should('be.visible').and('have.value', 'Synthetic');
  }

  function replaceDateOfBirth(value: string) {
    cy.get('.moj-js-datepicker-toggle').should('be.visible');
    cy.get(field('date_of_birth')).should('not.be.disabled').clear();
    cy.get(field('date_of_birth')).should('not.be.disabled').type(value);
  }

  it(
    'AC1, AC2, AC6, AC9. opens the complete form with preserved IDs, supplied age and native keyboard order',
    { tags: buildTags() },
    () => {
      cy.intercept('PUT', partyUrl, { statusCode: 500 }).as('unexpectedWrite');
      open();
      cy.get('h1').should('have.length', 1).and('have.text', 'Respondent details');
      cy.get('.govuk-caption-l').should('contain.text', header.accountNumber);
      cy.get(field('other_personal_information') + '-hint').should(($hint) => {
        expect($hint.text().trim()).to.equal(
          'For example, a passport number, social security number, or military service number',
        );
      });
      cy.contains('label', 'Reference (if applicable)').should('be.visible');
      cy.contains('You can add a different address for correspondence').should('be.visible');
      cy.contains('h2', 'Restrict personal information').should('be.visible');
      cy.contains('h3', 'Employer address').should('be.visible');
      cy.contains(
        'A flag will be added to the account to remind HMCTS staff not to share the respondent’s details with third parties',
      ).should('be.visible');
      for (const name of [
        'employer_name',
        'employee_reference',
        'employer_email_address',
        'employer_telephone_number',
      ]) {
        cy.get('label[for="' + field(name).slice(1) + '"]').should('have.css', 'font-weight', '700');
      }
      cy.get(field('third_party_country_id')).should(($select) => {
        expect($select[0].getBoundingClientRect().width).to.be.closeTo(
          $select[0].parentElement!.getBoundingClientRect().width,
          1,
        );
      });
      cy.get('app-cases-create-casefile-date-of-birth-age').should('not.exist');
      cy.contains('Age: 43').should('be.visible');
      cy.get(field('party_details')).should('be.focused');
      cy.press(Cypress.Keyboard.Keys.TAB);
      cy.get(field('title')).should('be.focused');
      cy.press(Cypress.Keyboard.Keys.TAB);
      cy.get(field('first_names')).should('be.focused');
      replaceDateOfBirth('09/06/1982');
      cy.get(field('date_of_birth')).blur();
      cy.contains('Age: 43').should('not.exist');
      replaceDateOfBirth('08/06/1982');
      cy.get(field('date_of_birth')).blur();
      cy.contains('Age: 43').should('be.visible');
      cy.injectAxe({ axeCorePath: 'node_modules/axe-core/axe.min.js' });
      cy.checkA11y();
      cy.screenshot('po-11763-respondent-editor');
      cy.viewport(320, 800);
      cy.document().its('documentElement.scrollWidth').should('be.lte', 320);
      cy.screenshot('po-11763-respondent-editor-320');
      cy.get('@unexpectedWrite.all').should('have.length', 0);
    },
  );

  it(
    'AC2, AC4, AC5. sends one complete PUT with the original token and shows changed data on return',
    { tags: buildTags() },
    () => {
      let saved = false;
      const changed = {
        ...party,
        name: { ...party.name, forenames: 'Updated' },
        mainEmail: 'updated@example.test',
        version: 'saved',
      };
      interceptAccountRead('header-summary', (request) =>
        request.reply({
          body: saved ? { ...header, name: changed.name } : header,
          headers: { ETag: saved ? '"saved"' : '"original"' },
        }),
      );
      interceptAccountRead('at-a-glance', (request) =>
        request.reply({
          body: saved ? { ...summary, respondent: { ...summary.respondent, name: changed.name } } : summary,
          headers: { ETag: saved ? '"saved"' : '"original"' },
        }),
      );
      cy.intercept('GET', partyUrl, (request) =>
        request.reply({ body: saved ? changed : party, headers: { ETag: saved ? '"saved"' : '"original"' } }),
      );
      cy.intercept('PUT', partyUrl, (request) => {
        expect(request.query).to.deep.equal({});
        expect(request.headers['if-match']).to.equal('"original"');
        expect(request.headers['business-unit-id']).to.equal(String(header.businessUnitId));
        expect(request.body.name.forenames).to.equal('Updated');
        expect(request.body.mainEmail).to.equal('updated@example.test');
        expect(request.body.aliases).to.deep.equal(
          [...(party.aliases ?? [])].sort((left, right) => left.sequence - right.sequence),
        );
        expect(request.body.address.countryId).to.equal(1);
        for (const key of ['age', 'version', 'respondentAccountId', 'respondentAccountPartyId'])
          expect(request.body).not.to.have.property(key);
        saved = true;
        request.reply({ body: changed, headers: { ETag: '"saved"' } });
      }).as('replace');
      setupRespondentOverview(detailsPath, true, { view: true, maintenance: 'owning' });
      cy.wait('@accountSummary');
      cy.get(S.tab('respondent')).click();
      cy.get(S.respondentPartyDetails).should('be.visible');
      cy.get(S.changeRespondentSection('party-details')).click();
      cy.get(field('first_names')).should('be.visible').and('have.value', 'Synthetic');
      cy.get(field('first_names')).clear().type('Updated');
      cy.get(field('main_email_address')).clear().type('updated@example.test');
      cy.get('#returnToCaseDetails').click();
      cy.wait('@replace');
      cy.get('@respondentRouter')
        .its('url')
        .should('eq', detailsPath + '#respondent');
      cy.contains('Respondent details updated.').should('be.visible');
      cy.get('app-cases-account-respondent-details-respondent-tab')
        .should('contain.text', 'Updated')
        .and('contain.text', 'updated@example.test');
      cy.get('@replace.all').should('have.length', 1);
      cy.get(S.tab('at-a-glance')).click();
      cy.wait('@accountSummary');
      cy.get(S.panel('at-a-glance')).should('contain.text', 'Updated');
      cy.get('@accountSummary.all').should('have.length', 2);
    },
  );

  it('AC4, AC5. confirms the write without response metadata and renders the fresh read', { tags: buildTags() }, () => {
    let saved = false;
    const changed = { ...party, name: { ...party.name, forenames: 'Saved' } };
    interceptAccountRead('header-summary', (request) =>
      request.reply({
        body: saved ? { ...header, name: changed.name } : header,
        headers: { ETag: saved ? '"saved"' : '"original"' },
      }),
    );
    cy.intercept('GET', partyUrl, (request) =>
      request.reply({ body: saved ? changed : party, headers: { ETag: saved ? '"saved"' : '"original"' } }),
    ).as('partyRead');
    cy.intercept('PUT', partyUrl, (request) => {
      expect(request.headers['if-match']).to.equal('"original"');
      expect(request.body.name.forenames).to.equal('Saved');
      saved = true;
      request.reply({ statusCode: 200, body: null });
    }).as('replace');
    open();
    cy.get(field('first_names')).clear().type('Saved');
    cy.get('#returnToCaseDetails').click();
    cy.wait('@replace').its('response.headers').should('not.have.property', 'etag');
    cy.get('@respondentRouter')
      .its('url')
      .should('eq', detailsPath + '#respondent');
    cy.contains('Respondent details updated.').should('be.visible');
    cy.get('app-cases-account-respondent-details-respondent-tab').should('contain.text', 'Saved');
    cy.get('@partyRead.all').should('have.length', 2);
    cy.get('@replace.all').should('have.length', 1);
  });

  it('AC4. prevents later edits while a delayed Save completes', { tags: buildTags() }, () => {
    let release: (() => void) | undefined;
    let saved = false;
    const changed = { ...party, name: { ...party.name, forenames: 'Submitted' } };
    interceptAccountRead('header-summary', (request) =>
      request.reply({
        body: saved ? { ...header, name: changed.name } : header,
        headers: { ETag: saved ? '"saved"' : '"original"' },
      }),
    );
    cy.intercept('GET', partyUrl, (request) =>
      request.reply({ body: saved ? changed : party, headers: { ETag: saved ? '"saved"' : '"original"' } }),
    );
    cy.intercept('PUT', partyUrl, (request) => {
      expect(request.body.name.forenames).to.equal('Submitted');
      expect(request.body.mainEmail).to.equal(party.mainEmail);
      return new Cypress.Promise<void>((resolve) => {
        release = () => {
          saved = true;
          request.reply({ body: changed, headers: { ETag: '"saved"' } });
          resolve();
        };
      });
    }).as('replace');
    open();
    cy.get(field('first_names')).clear().type('Submitted');
    cy.get('#returnToCaseDetails').click();
    cy.contains('output', 'Saving Respondent details').should('be.visible');
    cy.get('form').should('have.attr', 'inert');
    cy.get(field('main_email_address')).then(($input) => {
      $input[0].focus();
      cy.document().should((document) => expect(document.activeElement).not.to.equal($input[0]));
    });
    cy.press(Cypress.Keyboard.Keys.TAB);
    cy.document().should((document) => {
      expect(document.querySelector('form')!.contains(document.activeElement)).to.equal(false);
    });
    cy.get(field('main_email_address')).should('have.value', party.mainEmail);
    cy.then(() => {
      expect(release, 'the delayed save request').to.be.a('function');
      release!();
    });
    cy.wait('@replace');
    cy.get('@respondentRouter')
      .its('url')
      .should('eq', detailsPath + '#respondent');
    cy.get('app-cases-account-respondent-details-respondent-tab')
      .should('contain.text', 'Submitted')
      .and('contain.text', party.mainEmail);
  });

  for (const status of [409, 503]) {
    it(`AC4. retains edits after retryable ${status} and only saves again deliberately`, { tags: buildTags() }, () => {
      let attempts = 0;
      cy.intercept('PUT', partyUrl, (request) => {
        attempts++;
        request.reply(
          attempts === 1
            ? { statusCode: status, body: { retriable: true, operation_id: 'SYNTHETIC-SAVE' } }
            : { body: party, headers: { ETag: '"saved"' } },
        );
      }).as('replace');
      open();
      cy.get(field('first_names')).clear().type('Retained');
      cy.get('#returnToCaseDetails').click();
      cy.wait('@replace');
      cy.get('#respondent-change-error').should('contain.text', 'SYNTHETIC-SAVE');
      cy.get(field('first_names')).should('have.value', 'Retained');
      cy.get('#returnToCaseDetails').should('not.be.disabled');
      cy.get('form').should('not.have.attr', 'inert');
      cy.get('@replace.all').should('have.length', 1);
      cy.get('@respondentRouter')
        .its('url')
        .should('eq', editor + '#party-details');
      cy.get('#returnToCaseDetails').click();
      cy.wait('@replace');
      cy.get('@replace.all').should('have.length', 2);
    });
  }

  for (const status of [409, 403, 500]) {
    it(`AC4. lets the shared terminal ${status} destination open without a dirty prompt`, { tags: buildTags() }, () => {
      cy.intercept('PUT', partyUrl, {
        statusCode: status,
        body: { retriable: false, operation_id: 'SYNTHETIC-TERMINAL' },
      });
      open();
      cy.window().then((window) => cy.stub(window, 'confirm').as('confirm'));
      cy.get(field('first_names')).clear().type('Unsaved');
      cy.get('#returnToCaseDetails').click();
      const paths: Record<number, string> = {
        409: 'concurrency-failure',
        403: 'permission-denied',
        500: 'internal-server',
      };
      cy.get('@respondentRouter')
        .its('url')
        .should('eq', '/error/' + paths[status]);
      cy.get('main h1').should('be.visible');
      if (status === 500) cy.contains('Error code: SYNTHETIC-TERMINAL').should('be.visible');
      cy.get('app-cases-create-casefile-respondent-details-form').should('not.exist');
      cy.get('@confirm').should('not.have.been.called');
    });
  }

  for (const keepOutsideFocus of [false, true]) {
    it(
      keepOutsideFocus
        ? 'AC5, AC6. preserves chosen outside focus when the saved return Header fails'
        : 'AC5, AC6. focuses Return after the saved return Header fails and retries with Enter without another PUT',
      { tags: buildTags() },
      () => {
        let release: (() => void) | undefined;
        let allowReturn = false;
        let holdHeader = true;
        const failure = { statusCode: 503, body: { retriable: true, operation_id: 'RETURN-READ' } };
        open('restrictions');
        cy.intercept('PUT', partyUrl, { body: party, headers: { ETag: '"saved"' } }).as('replace');
        interceptAccountRead('header-summary', (request) => {
          request.alias = 'returnHeader';
          if (allowReturn) {
            request.reply({ body: header, headers: { ETag: '"original"' } });
            return;
          }
          if (!holdHeader) {
            request.reply(failure);
            return;
          }
          holdHeader = false;
          return new Cypress.Promise<void>((resolve) => {
            release = () => {
              request.reply(failure);
              resolve();
            };
          });
        });
        cy.get(field('restricted_information_reason')).clear().type('Updated restriction reason');
        cy.press(Cypress.Keyboard.Keys.TAB);
        cy.get(S.saveRespondentChanges).should('be.focused');
        pressDashboardEnter();
        cy.wait('@replace');
        cy.contains('Respondent details updated.').should('be.visible');
        if (keepOutsideFocus) cy.get('header a').first().focus().should('be.focused').as('outsideFocus');
        cy.wrap(null)
          .should(() => expect(release, 'the pending return Header').to.be.a('function'))
          .then(() => release!());
        cy.wait('@returnHeader');
        cy.get<Router>('@respondentRouter').should((router) => expect(router.currentNavigation()).to.equal(null));
        cy.get(S.respondentChangeReturn)
          .should('be.visible')
          .and('have.attr', 'href', detailsPath + '#respondent');
        cy.contains('Respondent details updated.').should('be.visible');
        if (keepOutsideFocus) cy.get('@outsideFocus').should('be.focused');
        else {
          cy.get(S.respondentChangeReturn).should('be.focused');
          cy.then(() => {
            allowReturn = true;
          });
          pressDashboardEnter();
          cy.get(S.respondentPartyHeading).should('be.visible');
          cy.get('@respondentRouter')
            .its('url')
            .should('eq', detailsPath + '#respondent');
        }
        cy.get('@replace.all').should('have.length', 1);
      },
    );
  }

  for (const keepOutsideFocus of [false, true]) {
    it(
      keepOutsideFocus
        ? 'AC4, AC6. should preserve chosen focus outside the form after Save fails'
        : 'AC4, AC6. should focus the failed Save error and bring it into view after keyboard submission',
      { tags: buildTags() },
      () => {
        let release: (() => void) | undefined;
        cy.viewport(1000, 660);
        cy.intercept(
          'PUT',
          partyUrl,
          (request) =>
            new Cypress.Promise<void>((resolve) => {
              release = () => {
                request.reply({ statusCode: 503, body: { retriable: true, operation_id: 'SYNTHETIC-SAVE' } });
                resolve();
              };
            }),
        ).as('replace');
        open();
        cy.get(field('first_names')).clear().type('Retained');
        cy.get(S.saveRespondentChanges).focus().should('be.focused').type('{enter}');
        cy.get('form').should('have.attr', 'inert');
        if (keepOutsideFocus) cy.get('header a').first().focus().should('be.focused').as('outsideFocus');
        else cy.screenshot('po-11763-save-pending-before-recovery', { capture: 'viewport' });
        cy.then(() => {
          expect(release, 'the pending Save').to.be.a('function');
          release!();
        });
        cy.wait('@replace');
        cy.get(S.respondentChangeError).should('contain.text', 'SYNTHETIC-SAVE');
        cy.get(field('first_names')).should('have.value', 'Retained');
        cy.get('form').should('not.have.attr', 'inert');
        if (keepOutsideFocus) {
          cy.get('@outsideFocus').should('be.focused');
        } else {
          cy.get(S.respondentChangeError)
            .should('be.focused')
            .should(($banner) => {
              const box = $banner[0].getBoundingClientRect();
              expect(box.top).to.be.at.least(0);
              expect(box.bottom).to.be.at.most($banner[0].ownerDocument.defaultView!.innerHeight);
            });
          cy.screenshot('po-11763-failed-save-focused', { capture: 'viewport' });
        }
        cy.get('@replace.all').should('have.length', 1);
      },
    );
  }

  it('AC5. keeps a calendar-only date of birth change when leaving is declined', { tags: buildTags() }, () => {
    cy.intercept('PUT', partyUrl, { statusCode: 500 }).as('replace');
    open();
    cy.get(field('date_of_birth')).should('have.value', '08/06/1982');
    cy.contains('button', 'Choose date').click();
    cy.contains('button', 'Wednesday 9 June 1982').click();
    cy.get(field('date_of_birth')).should('have.value', '09/06/1982');
    cy.window().then((window) => {
      const event = new window.Event('beforeunload', { cancelable: true });
      window.dispatchEvent(event);
      expect(event.defaultPrevented).to.be.true;
      cy.stub(window, 'confirm').as('confirm').returns(false);
    });
    cy.contains('a', 'Cancel').click();
    cy.get('@confirm').should('have.been.calledOnceWithExactly', UNSAVED_CHANGES_WARNING);
    cy.get(field('date_of_birth')).should('be.visible').and('have.value', '09/06/1982');
    cy.contains('button', 'Choose date').click();
    cy.contains('button', 'Tuesday 8 June 1982').click();
    cy.get(field('date_of_birth')).should('have.value', '08/06/1982');
    cy.window().then((win) => {
      const event = new win.Event('beforeunload', { cancelable: true });
      win.dispatchEvent(event);
      expect(event.defaultPrevented).to.be.false;
    });
    cy.contains('a', 'Cancel').click();
    cy.get('@respondentRouter')
      .its('url')
      .should('eq', detailsPath + '#respondent');
    cy.get('app-cases-account-respondent-details-respondent-tab').should('be.visible');
    cy.get('@confirm').should('have.been.calledOnceWithExactly', UNSAVED_CHANGES_WARNING);
    cy.get('@replace.all').should('have.length', 0);
  });

  it(
    'AC5. Cancel keeps edits when departure is rejected, then returns to the current account after discard',
    { tags: buildTags() },
    () => {
      cy.intercept('PUT', partyUrl, { statusCode: 500 }).as('replace');
      open('employment-details');
      cy.get(field('employment_details')).should('be.focused');
      cy.window().then((window) => {
        const confirm = cy.stub(window, 'confirm').as('confirm');
        confirm.onFirstCall().returns(false);
        confirm.onSecondCall().returns(true);
      });
      cy.get(field('first_names')).clear().type('Retained');
      cy.contains('a', 'Cancel').click();
      cy.get(field('first_names')).should('have.value', 'Retained');
      cy.get('@confirm').should('have.been.calledOnceWithExactly', UNSAVED_CHANGES_WARNING);
      cy.contains('a', 'Cancel').click();
      cy.get('@respondentRouter')
        .its('url')
        .should('eq', detailsPath + '#respondent');
      cy.get('app-cases-account-respondent-details-respondent-tab').should('be.visible');
      cy.get('@confirm').should('have.been.calledTwice');
      cy.get('@replace.all').should('have.length', 0);
    },
  );

  it(
    'AC7. accepts today but rejects a future DOB with errors connected to the existing control',
    { tags: buildTags() },
    () => {
      open();
      const today = new Date();
      const format = (date: Date) =>
        `${String(date.getDate()).padStart(2, '0')}/${String(date.getMonth() + 1).padStart(2, '0')}/${date.getFullYear()}`;
      replaceDateOfBirth(format(today));
      cy.get(field('first_names')).clear();
      cy.get('#returnToCaseDetails').click();
      cy.get('.govuk-error-summary').should('contain.text', 'Enter respondent’s first name(s)');
      cy.get(field('date_of_birth')).should('not.have.attr', 'aria-invalid', 'true');
      const tomorrow = new Date(today);
      tomorrow.setDate(today.getDate() + 1);
      replaceDateOfBirth(format(tomorrow));
      cy.get('#returnToCaseDetails').click();
      cy.contains('.govuk-error-summary a', 'Date must be in the past').should('be.visible').click();
      cy.get(field('date_of_birth')).should('be.focused');
    },
  );

  it('AC4. prevents duplicate rapid form submissions', { tags: buildTags() }, () => {
    cy.intercept('PUT', partyUrl, { body: party, headers: { ETag: '"saved"' } }).as('replace');
    open();
    cy.get('form').then(($form) => {
      $form[0].dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
      $form[0].dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    cy.wait('@replace');
    cy.get('@respondentRouter')
      .its('url')
      .should('eq', detailsPath + '#respondent');
    cy.get('@replace.all').should('have.length', 1);
  });
});
