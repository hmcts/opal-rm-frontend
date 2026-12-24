import { clickFormAction } from '../../../support/utils/click-form-action';
import { UNSAVED_CHANGES_WARNING } from '../../../shared/constants/create-casefile-test-copy.constant';
import { ApplicantAccountDetailsSelectors as S } from '../../../shared/selectors/applicant-account-details.selectors';
import { pressDashboardEnter } from '../../../support/utils/press-dashboard-enter';
import type { Router } from '@angular/router';
import {
  APPLICANT_EDIT_DETAILS_MOCK as details,
  APPLICANT_EDIT_ORGANISATION_MOCK as organisation,
} from 'src/app/flows/services/opal-maintenance-service/mocks/opal-maintenance-applicant-edit.mock';
import { APPLICANT_ACCOUNT_HEADER_MOCK as header } from 'src/app/flows/services/opal-maintenance-service/mocks/opal-maintenance-applicant-account.mock';
import {
  applicantChangeApi as api,
  applicantChangePath as editor,
  setupApplicantChange,
} from './setup/applicant-change.setup';
import { detailsPath } from './applicant-overview.setup';
const tags = () => ['@JIRA-STORY:PO-11765', '@JIRA-EPIC:PO-6507', '@JIRA-LABEL:release-1c-rm-account-details'];
function tabTo(selector: string, remaining = 70): void {
  cy.document().then((document) => {
    if (document.activeElement?.matches(selector)) return;
    expect(remaining, 'reachable by forward Tab').to.be.greaterThan(0);
    cy.press(Cypress.Keyboard.Keys.TAB);
    tabTo(selector, remaining - 1);
  });
}
describe('PO-11765 Change Applicant details', () => {
  beforeEach(() => {
    cy.intercept('PATCH', api, { statusCode: 503, body: { retriable: true, operation_id: 'SAVE-FAILED' } }).as('patch');
  });
  it(
    'AC1, AC2, AC6, AC10. opens from one Header with supplied age, ordered keyboard focus, RM labels and reflow',
    { tags: tags() },
    () => {
      setupApplicantChange();
      cy.get(S.field('first_names')).should('have.value', 'Synthetic');
      cy.get('h1').should('have.text', 'Applicant details').and('be.focused');
      cy.get('@editHeader.all').should('have.length', 1);
      cy.press(Cypress.Keyboard.Keys.TAB);
      cy.get(S.field('title')).should('be.focused');
      cy.contains('Age: 43').should('be.visible');
      cy.get('app-cases-create-casefile-date-of-birth-age').should('not.exist');
      cy.get('.moj-js-datepicker-toggle').should('be.visible');
      cy.get(S.field('date_of_birth')).should('not.be.disabled').clear();
      cy.get(S.field('date_of_birth')).should('not.be.disabled').type('09/06/1982');
      cy.contains('Age: 43').should('not.exist');
      cy.get(S.field('date_of_birth')).clear();
      cy.get(S.field('date_of_birth')).should('not.be.disabled').type('08/06/1982');
      cy.contains('Age: 43').should('be.visible');
      cy.contains('label', 'Reference (if applicable)').should('be.visible');
      cy.contains('h2', 'Restrict personal information').should('be.visible');
      cy.get('#primaryNavigation').should('not.exist');
      cy.injectAxe({ axeCorePath: 'node_modules/axe-core/axe.min.js' });
      cy.checkA11y();
      cy.screenshot('po-11765-applicant-editor-desktop');
      cy.viewport(320, 900);
      cy.document().its('documentElement.scrollWidth').should('be.lte', 320);
      cy.screenshot('po-11765-applicant-editor-320');
    },
  );
  it(
    'AC2, AC4, AC5. sends one complete PATCH with the original token and shows fresh values after saving',
    { tags: tags() },
    () => {
      let saved = false;
      const changed = {
        ...details,
        name: { ...details.name, forenames: 'Updated' },
        mainEmail: 'updated@example.test',
      };
      setupApplicantChange();
      cy.get(S.field('first_names')).should('be.visible').clear().type('Updated');
      cy.get(S.field('main_email_address')).clear().type('updated@example.test');
      cy.intercept('GET', api + '/header-summary', (request) =>
        request.reply({ body: { ...header, name: changed.name }, headers: { ETag: '"saved"' } }),
      );
      cy.intercept('GET', api, (request) =>
        request.reply({ body: saved ? changed : details, headers: { ETag: '"saved"' } }),
      );
      cy.intercept('PATCH', api, (request) => {
        expect(request.query).to.deep.equal({});
        expect(request.headers['if-match']).to.equal('"original"');
        expect(request.headers['business-unit-id']).to.equal('44');
        expect(Object.keys(request.body)).to.deep.equal(['applicantDetails']);
        expect(request.body.applicantDetails.name.forenames).to.equal('Updated');
        expect(request.body.applicantDetails.mainEmail).to.equal('updated@example.test');
        expect(request.body.applicantDetails.aliases[0]).to.include({ aliasId: 1, sequence: 1 });
        saved = true;
        request.reply({ statusCode: 204 });
      }).as('save');
      cy.get(S.save).click();
      cy.wait('@save');
      cy.get('@applicantRouter')
        .its('url')
        .should('eq', detailsPath + '#applicant');
      cy.get('#applicant-details-heading').should('be.visible');
      cy.contains('updated@example.test').should('be.visible');
      cy.get(S.saved).should('contain.text', 'Applicant details updated.');
      cy.get('@save.all').should('have.length', 1);
    },
  );
  it(
    'AC4, AC6. keyboard Save failure brings the banner into view and keeps edits for a deliberate retry',
    { tags: tags() },
    () => {
      setupApplicantChange();
      cy.get('h1').should('be.focused');
      cy.intercept('PATCH', api, {
        statusCode: 503,
        delay: 100,
        body: { retriable: true, operation_id: 'KEYBOARD-SAVE' },
      }).as('saveFailure');
      tabTo(S.save);
      cy.get(S.save).should('be.focused').type('{enter}');
      cy.wait('@saveFailure');
      cy.get(S.error).should('be.focused').and('be.visible').and('contain.text', 'KEYBOARD-SAVE');
      cy.get(S.field('first_names')).should('have.value', 'Synthetic');
      cy.get(S.save).should('not.be.disabled');
    },
  );
  for (const body of [details, organisation]) {
    for (const accountNumber of ['NONUK123', 'ACC-123']) {
      it(
        `AC2, AC8. should preserve non-UK account number ${accountNumber} on an email-only save for an ${body.kind}`,
        { tags: tags() },
        () => {
          const bank = {
            type: 'Non-UK bank account',
            nameOnAccount: 'Synthetic',
            paymentReference: 'Example',
            accountNumber,
          } as const;
          const mainEmail = 'contact@example.test';
          setupApplicantChange({ body: { ...body, bank } });
          cy.get(S.field('non_uk_bank_account_number', body.kind)).should('have.value', bank.accountNumber);
          cy.get(S.field('main_email_address', body.kind)).clear().type(mainEmail);
          cy.intercept('PATCH', api, { statusCode: 204 }).as('save');
          cy.get(S.save).click();
          cy.wait('@save')
            .its('request.body.applicantDetails')
            .should((patch) => {
              expect(patch.mainEmail).to.equal(mainEmail);
              expect(patch.bank).to.include(bank);
            });
          cy.get(S.saved).should('contain.text', 'Applicant details updated.');
          cy.contains(bank.accountNumber).should('be.visible');
        },
      );
    }

    it(
      `AC4. should prevent later edits during a pending ${body.kind} Save and unlock on failure`,
      { tags: tags() },
      () => {
        let release: (() => void) | undefined;
        const email = S.field('main_email_address', body.kind);
        setupApplicantChange({ body });
        cy.get(email).should('be.visible').clear().type('submitted@example.test');
        cy.intercept('PATCH', api, (request) => {
          expect(request.body.applicantDetails.mainEmail).to.equal('submitted@example.test');
          return new Cypress.Promise<void>((resolve) => {
            release = () => {
              request.reply({ statusCode: 503, body: { retriable: true, operation_id: 'SAVE-FAILED' } });
              resolve();
            };
          });
        }).as('pendingSave');
        cy.get(S.save).click();
        cy.contains('output', 'Saving Applicant details').should('be.visible');
        cy.get('form').should('have.attr', 'inert');
        cy.get(email).then(($input) => $input[0].focus());
        cy.get(email).should('not.be.focused');
        cy.press(Cypress.Keyboard.Keys.TAB);
        cy.document().should((document) => {
          expect(document.querySelector('form')!.contains(document.activeElement)).to.equal(false);
        });
        cy.wrap(null)
          .should(() => expect(release, 'the pending Save').to.be.a('function'))
          .then(() => release!());
        cy.wait('@pendingSave');
        cy.get(S.error).should('contain.text', 'SAVE-FAILED');
        cy.get('form').should('not.have.attr', 'inert');
        cy.get(email).should('have.value', 'submitted@example.test').clear().type('corrected@example.test');
        cy.get(email).should('have.value', 'corrected@example.test');
        cy.get('@pendingSave.all').should('have.length', 1);
      },
    );
  }

  for (const keepOutsideFocus of [false, true]) {
    it(
      keepOutsideFocus
        ? 'AC5, AC6. preserves chosen outside focus when the saved return Header fails'
        : 'AC5, AC6. focuses Return after the saved return Header fails and retries with Enter without another PATCH',
      { tags: tags() },
      () => {
        let release: (() => void) | undefined;
        let allowReturn = false;
        let holdHeader = true;
        const failure = { statusCode: 503, body: { retriable: true, operation_id: 'RETURN-READ' } };
        setupApplicantChange();
        cy.get(S.field('first_names')).should('be.visible').clear().type('Saved');
        cy.intercept('PATCH', api, { statusCode: 204 }).as('save');
        cy.intercept('GET', api + '/header-summary', (request) => {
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
        }).as('returnHeader');
        tabTo(S.save);
        cy.get(S.save).should('be.focused');
        pressDashboardEnter();
        cy.wait('@save');
        cy.get(S.saved).should('contain.text', 'Applicant details updated.');
        if (keepOutsideFocus) cy.get('header a').first().focus().should('be.focused').as('outsideFocus');
        cy.wrap(null)
          .should(() => expect(release, 'the pending return Header').to.be.a('function'))
          .then(() => release!());
        cy.wait('@returnHeader');
        cy.get<Router>('@applicantRouter').should((router) => expect(router.currentNavigation()).to.equal(null));
        cy.get(S.savedReturn)
          .should('be.visible')
          .and('have.attr', 'href', detailsPath + '#applicant');
        cy.get(S.saved).should('contain.text', 'Applicant details updated.');
        if (keepOutsideFocus) cy.get('@outsideFocus').should('be.focused');
        else {
          cy.get(S.savedReturn).should('be.focused');
          cy.then(() => {
            allowReturn = true;
          });
          pressDashboardEnter();
          cy.get('#applicant-details-heading').should('be.visible');
          cy.get('@applicantRouter')
            .its('url')
            .should('eq', detailsPath + '#applicant');
        }
        cy.get('@save.all').should('have.length', 1);
      },
    );
  }

  it('AC2, AC3. keeps withheld banking out of validation and out of the PATCH', { tags: tags() }, () => {
    setupApplicantChange({ body: { ...details, bank: null } });
    cy.get(S.field('first_names')).should('be.visible');
    cy.contains('You do not have permission to view bank details on this account').should('be.visible');
    cy.get(S.field('bank_type')).should('not.exist');
    cy.get(S.save).click();
    cy.wait('@patch').its('request.body.applicantDetails').should('not.have.property', 'bank');
  });
  it('AC2, AC8. permits blank non-UK identifiers and sends explicit UK-field clears', { tags: tags() }, () => {
    setupApplicantChange();
    cy.get(S.field('first_names')).should('be.visible');
    cy.get(S.field('bank_type') + '-non-uk').check();
    cy.get(S.field('non_uk_bank_name_on_account')).type('Synthetic');
    cy.get(S.field('non_uk_bank_payment_reference')).type('Example');
    cy.get(S.save).click();
    cy.wait('@patch')
      .its('request.body.applicantDetails.bank')
      .should('include', { type: 'Non-UK bank account', bic: null, iban: null, sortCode: null });
  });
  it('AC2, AC8. sends explicit None and clears the previous bank details', { tags: tags() }, () => {
    setupApplicantChange();
    cy.get(S.field('first_names')).should('be.visible');
    cy.get(S.field('bank_type') + '-none').check();
    cy.get(S.save).click();
    cy.wait('@patch')
      .its('request.body.applicantDetails.bank')
      .should('include', { type: 'None or not applicable', nameOnAccount: null, accountNumber: null, sortCode: null });
  });
  // Keep Country and the actions on screen together when the list closes.
  const shortIndividual = { ...details, thirdParty: null, restricted: false, restrictionReason: null };
  for (const { label, body } of [
    { label: 'Organisation', body: organisation },
    { label: 'Individual with banking withheld', body: { ...shortIndividual, bank: null } },
    {
      label: 'Individual with no bank details',
      body: { ...shortIndividual, bank: { type: 'None or not applicable' as const } },
    },
  ]) {
    describe(`${label} country autocomplete`, () => {
      const country = S.field('country_id-autocomplete', body.kind);
      const email = S.field('main_email_address', body.kind);
      const updatedEmail = 'changed@example.test';

      beforeEach(() => {
        cy.viewport(1440, 1000);
      });

      function openList(query = '') {
        setupApplicantChange({ body });
        cy.get(email).clear().type(updatedEmail);
        cy.get(country).should('have.value', 'United Kingdom').click();
        if (query) cy.get(country).clear().type(query);
        cy.get('.autocomplete__menu--visible').should('be.visible');
      }

      function highlightCountry() {
        setupApplicantChange({ body: { ...body, address: { ...body.address!, countryId: 999 } } });
        cy.get(country).type('United{downArrow}');
        cy.focused().should('have.attr', 'role', 'option');
      }

      function cancelOnce() {
        cy.window().then((win) => {
          cy.stub(win, 'confirm').as('confirm').returns(false);
        });
        clickFormAction(S.cancel);
        cy.get('@confirm').should('have.been.calledOnceWithExactly', UNSAVED_CHANGES_WARNING);
        cy.get('@patch.all').should('have.length', 0);
      }

      it('AC2, AC9. saves on the first click with the country list open', { tags: tags() }, () => {
        openList();
        clickFormAction(S.save);
        cy.wait('@patch')
          .its('request.body.applicantDetails')
          .should((patch) => {
            expect(patch.mainEmail).to.equal(updatedEmail);
            expect(patch.address.countryId).to.equal(826);
          });
        cy.get('@patch.all').should('have.length', 1);
      });

      it('AC2, AC9. commits the highlighted country before saving', { tags: tags() }, () => {
        highlightCountry();
        clickFormAction(S.save);
        cy.wait('@patch').its('request.body.applicantDetails.address.countryId').should('eq', 826);
      });

      it('AC5. warns on the first Cancel when the highlighted country is the only edit', { tags: tags() }, () => {
        highlightCountry();
        cancelOnce();
        cy.get(country).should('have.value', 'United Kingdom');
      });

      for (const query of ['Uni', 'Unmatched']) {
        it(`AC4, AC9. shows a country error on the first click for "${query}"`, { tags: tags() }, () => {
          openList(query);
          clickFormAction(S.save);
          cy.contains('.govuk-error-summary a', 'Select a country').should('be.visible');
          cy.get('@patch.all').should('have.length', 0);
        });
      }

      for (const query of ['', 'Uni', 'Unmatched']) {
        it(
          `AC5. warns on the first Cancel with ${query || 'the current country'} in the open list`,
          { tags: tags() },
          () => {
            openList(query);
            cancelOnce();
            cy.get(email).should('have.value', updatedEmail);
          },
        );
      }
    });
  }

  function expectUnloadWarning(expected: boolean): void {
    cy.window().then((win) => {
      const event = new win.Event('beforeunload', { cancelable: true });
      win.dispatchEvent(event);
      expect(event.defaultPrevented).to.equal(expected);
    });
  }

  function cancelRestoredApplicant(): void {
    expectUnloadWarning(false);
    cy.get(S.cancel).focus();
    cy.press(Cypress.Keyboard.Keys.ENTER);
    cy.get('@applicantRouter')
      .its('url')
      .should('eq', detailsPath + '#applicant');
    cy.get('#applicant-details-heading').should('be.visible');
  }

  it('AC5. should leave without a warning after restoring the organisation name', { tags: tags() }, () => {
    setupApplicantChange({ body: organisation });
    const name = S.field('name', 'organisation');
    cy.get(name).should('have.value', 'SYNTHETIC ORG').clear().type('changed');
    expectUnloadWarning(true);
    cy.window().then((win) => {
      cy.stub(win, 'confirm').as('confirm').returns(false);
    });
    cy.get(name).clear().type('synthetic org').should('have.value', 'SYNTHETIC ORG');
    cancelRestoredApplicant();
    cy.get('@confirm').should('not.have.been.called');
    cy.get('@patch.all').should('have.length', 0);
  });

  it('AC2, AC7. opens organisation fields and never sends hidden individual groups', { tags: tags() }, () => {
    setupApplicantChange({ body: organisation });
    cy.get(S.field('name', 'organisation')).should('have.value', 'SYNTHETIC ORG');
    cy.get(S.field('first_names')).should('not.exist');
    cy.get(S.save).click();
    cy.wait('@patch')
      .its('request.body.applicantDetails')
      .should((patch) => {
        for (const key of ['aliases', 'dateOfBirth', 'thirdParty', 'restricted', 'restrictionReason'])
          expect(patch).not.to.have.property(key);
      });
  });
  it(
    'AC7, AC9. requires an unavailable main country to be reselected before saving another change',
    { tags: tags() },
    () => {
      setupApplicantChange({
        body: { ...details, address: { ...details.address!, countryId: 999, country: undefined } },
      });
      cy.get(S.field('first_names')).should('be.visible');
      cy.contains('The previously selected country is no longer available.').should('be.visible');
      cy.get(S.save).click();
      cy.contains('Select a country').should('be.visible');
      cy.get('.govuk-error-summary a').contains('Select a country').click();
      cy.get(S.countryAutocomplete).should('be.focused');
      cy.get('@patch.all').should('have.length', 0);
      cy.get(S.countryAutocomplete).type('United{downArrow}{enter}');
      cy.get(S.countryAutocomplete).should('have.value', 'United Kingdom');
      cy.get(S.save).click();
      cy.wait('@patch').its('request.body.applicantDetails.address.countryId').should('eq', 826);
    },
  );
  it(
    'AC7, AC9. requires an unavailable third-party country or deliberate removal of that group',
    { tags: tags() },
    () => {
      setupApplicantChange({
        body: {
          ...details,
          thirdParty: {
            ...details.thirdParty!,
            address: { ...details.thirdParty!.address!, countryId: 999, country: 'Previous example' },
          },
        },
      });
      cy.get(S.field('first_names')).should('be.visible');
      cy.get(S.save).click();
      cy.get('@patch.all').should('have.length', 0);
      cy.get(S.field('third_party_country_id')).select('826');
      cy.get(S.save).click();
      cy.wait('@patch').its('request.body.applicantDetails.thirdParty.address.countryId').should('eq', 826);
    },
  );
  it('AC5. keeps a calendar-only date of birth change when leaving is declined', { tags: tags() }, () => {
    setupApplicantChange();
    const dateOfBirth = S.field('date_of_birth');
    cy.get(dateOfBirth).should('have.value', '08/06/1982');
    cy.contains('button', 'Choose date').click();
    cy.contains('button', 'Wednesday 9 June 1982').click();
    cy.get(dateOfBirth).should('have.value', '09/06/1982');
    expectUnloadWarning(true);
    cy.window().then((window) => {
      cy.stub(window, 'confirm').as('confirm').returns(false);
    });
    cy.get(S.cancel).click();
    cy.get('@confirm').should('have.been.calledOnceWithExactly', UNSAVED_CHANGES_WARNING);
    cy.get(dateOfBirth).should('be.visible').and('have.value', '09/06/1982');
    cy.contains('button', 'Choose date').click();
    cy.contains('button', 'Tuesday 8 June 1982').click();
    cy.get(dateOfBirth).should('have.value', '08/06/1982');
    cancelRestoredApplicant();
    cy.get('@confirm').should('have.been.calledOnceWithExactly', UNSAVED_CHANGES_WARNING);
    cy.get('@patch.all').should('have.length', 0);
  });

  it(
    'AC5. retains a rejected dirty Cancel and returns to the current Applicant tab after confirmation',
    { tags: tags() },
    () => {
      setupApplicantChange();
      cy.get(S.field('first_names')).should('be.visible').clear().type('Retained');
      cy.window().then((window) => {
        const confirm = cy.stub(window, 'confirm').as('confirm');
        confirm.onFirstCall().returns(false);
        confirm.onSecondCall().returns(true);
      });
      cy.get(S.cancel).click();
      cy.get('@confirm').should('have.been.calledOnceWithExactly', UNSAVED_CHANGES_WARNING);
      cy.get('@applicantRouter')
        .its('url')
        .should('eq', editor + '#party-details');
      cy.get(S.field('first_names')).should('have.value', 'Retained');
      cy.get(S.cancel).click();
      cy.get('@applicantRouter')
        .its('url')
        .should('eq', detailsPath + '#applicant');
      cy.get('#applicant-details-heading').should('be.visible');
      cy.get('@confirm').should('have.been.calledTwice');
      cy.get('@patch.all').should('have.length', 0);
    },
  );
  for (const status of [409, 403, 500])
    it(`AC4. follows the shared terminal ${status} flow without replaying the PATCH`, { tags: tags() }, () => {
      setupApplicantChange();
      cy.get(S.field('first_names')).should('be.visible').clear().type('Changed');
      cy.intercept('PATCH', api, { statusCode: status, body: { retriable: false, operation_id: 'TERMINAL-SAVE' } }).as(
        'terminal',
      );
      cy.get(S.save).click();
      cy.wait('@terminal');
      cy.get('@applicantRouter').its('url').should('include', '/error/');
      cy.get('h1').should('be.visible');
      cy.get('form').should('not.exist');
      cy.get('@terminal.all').should('have.length', 1);
    });
  it('AC3. returns owning-unit denial to the same Applicant tab', { tags: tags() }, () => {
    setupApplicantChange({ maintenanceUnit: 45 });
    cy.contains('h1', 'You do not have permission for this').should('be.visible');
    cy.get('#applicant-account-change-return').should('have.attr', 'href', detailsPath + '#applicant');
    cy.get('@editDetails.all').should('have.length', 0);
    cy.get('@editCountries.all').should('have.length', 0);
  });
  for (const release of [false, 'unresolved'] as const)
    it('AC1. blocks direct editing when release is ' + release, { tags: tags() }, () => {
      setupApplicantChange({ release });
      cy.get('@applicantRouter').its('url').should('include', 'access-denied');
      cy.get('@editHeader.all').should('have.length', 0);
      cy.get('form').should('not.exist');
    });
  it(
    'AC8, AC9. rejects a non-numeric foreign account number and preserves leading zeroes after correction',
    { tags: tags() },
    () => {
      setupApplicantChange({
        body: {
          ...details,
          bank: { type: 'Non-UK bank account', nameOnAccount: 'Synthetic', paymentReference: 'Example' },
        },
      });
      cy.get(S.field('non_uk_bank_account_number')).should('be.visible').type('ABC123');
      cy.get(S.save).click();
      cy.contains('Account number must only contain numbers').should('be.visible');
      cy.get('@patch.all').should('have.length', 0);
      cy.get(S.field('non_uk_bank_account_number')).clear().type('001234567890');
      cy.get(S.save).click();
      cy.wait('@patch').its('request.body.applicantDetails.bank.accountNumber').should('eq', '001234567890');
    },
  );
});
