import { clickFormAction } from '../../../support/utils/click-form-action';
import { UNSAVED_CHANGES_WARNING } from '../../../shared/constants/create-casefile-test-copy.constant';
import { MinorCreditorAccountDetailsSelectors as S } from '../../../shared/selectors/minor-creditor-account-details.selectors';
import { MINOR_CREDITOR_ACCOUNT_BANK_STATES_MOCK as banks } from 'src/app/flows/cases/services/opal-maintenance-service/mocks/opal-maintenance-minor-creditor-bank.mock';
import { MINOR_CREDITOR_ACCOUNT_HEADER_MOCK as header } from 'src/app/flows/cases/services/opal-maintenance-service/mocks/opal-maintenance-minor-creditor-account.mock';
import { detailsPath } from './minor-creditor-overview.setup';
import {
  changePath,
  creditorApi as api,
  creditorEditorDetails as details,
  owner,
  setupCreditorChange,
} from './minor-creditor-change.setup';

const buildTags = () => ['@JIRA-STORY:PO-11768', '@JIRA-EPIC:PO-6507', '@JIRA-LABEL:release-1c-rm-account-details'];
const organisation = { ...details, kind: 'organisation', name: { organisationName: 'Test organisation' } } as const;
const nonUk = {
  type: 'Non-UK bank account',
  details: { nameOnAccount: 'Test payee', paymentReference: 'Test payment', accountNumber: 'ACC-123' },
} as const;
const noneGroup = { bank_account_type: 'None or not applicable', uk_bank_details: null, non_uk_bank_details: null };
const permission = 'You do not have permission to view bank details on this account';
const first = S.field('first_names');
const line1 = S.field('address_line_1');
const bankType = S.field('bank_type');
const nonUkNumber = S.field('non_uk_bank_account_number');
const saved = 'Minor creditor details updated.';
const route = () => cy.get('@minorCreditorRouter').its('url');
const returnPath = detailsPath + '#creditor';

function tabToSave(remaining = 40): void {
  cy.document().then((page) => {
    if (page.activeElement?.matches(S.editSave)) return;
    expect(remaining, 'Save is reachable using forward Tab').to.be.greaterThan(0);
    cy.press(Cypress.Keyboard.Keys.TAB);
    tabToSave(remaining - 1);
  });
}

describe('PO-11768 Change Minor creditor details', () => {
  beforeEach(() => {
    cy.intercept('PATCH', api, { statusCode: 503, body: { retriable: true, operation_id: 'SAVE-FAILED' } }).as('patch');
  });

  it(
    'AC1, AC6. should load data from one Header with keyboard focus, accessible labels and narrow reflow',
    { tags: buildTags() },
    () => {
      setupCreditorChange();
      cy.get(first).should('have.value', 'Synthetic');
      cy.get('h1').should('have.length', 1).and('have.text', 'Minor creditor details').and('be.focused');
      cy.get('.govuk-caption-l').should('contain.text', header.accountNumber);
      cy.get('@editorHeader.all').should('have.length', 1);
      cy.get('@editorDetails.all').should('have.length', 1);
      cy.wait('@countries').its('request.query.active').should('eq', 'true');
      cy.get(S.country).should('have.value', 'United Kingdom');
      cy.get('#primaryNavigation').should('not.exist');
      cy.press(Cypress.Keyboard.Keys.TAB);
      cy.get(S.field('type-individual')).should('be.focused');
      cy.injectAxe({ axeCorePath: 'node_modules/axe-core/axe.min.js' });
      cy.checkA11y();
      cy.viewport(320, 700);
      cy.document().should((doc) =>
        expect(doc.documentElement.scrollWidth).to.be.at.most(doc.documentElement.clientWidth),
      );
    },
  );

  it(
    'AC2, AC5. should PATCH multiple sections once and show fresh data and one confirmation on return',
    { tags: buildTags() },
    () => {
      setupCreditorChange();
      cy.get(first).should('have.value', 'Synthetic').clear().type('Changed');
      cy.get(line1).clear().type('Test line');
      cy.get(S.field('uk_bank_sort_code')).clear().type('00-22-33');
      const name = { title: 'Ms', forenames: 'Changed', surname: 'Example' };
      const headers = { ETag: '"8"' };
      cy.intercept('GET', api + '/header-summary', { headers, body: { ...header, name, businessUnitId: owner } }).as(
        'freshHeader',
      );
      cy.intercept('GET', api, {
        headers,
        body: {
          ...details,
          name,
          address: { ...details.address, lines: ['Test line', 'Example Town'] },
          bank: { ...details.bank, details: { ...details.bank.details, sortCode: '002233' } },
        },
      }).as('freshDetails');
      cy.intercept('PATCH', api, { statusCode: 200, headers, body: {} }).as('saved');
      cy.get(S.editSave).click();
      cy.wait('@saved').then(({ request }) => {
        expect(request.headers['if-match']).to.eq('"7"');
        expect(String(request.headers['business-unit-id'])).to.eq(String(owner));
        expect(request.body).to.deep.equal({
          minor_creditor_details: {
            party_id: String(details.partyId),
            party_details: {
              organisation: false,
              individual_details: { title: 'Ms', forenames: 'Changed', surname: 'Example' },
              organisation_details: null,
            },
            address_details: {
              address_line_1: 'Test line',
              address_line_2: 'Example Town',
              address_line_3: null,
              address_line_4: null,
              address_line_5: null,
              postcode: details.address!.postcode,
              country_id: '826',
            },
            bank_account_details: {
              bank_account_type: 'UK Bank',
              non_uk_bank_details: null,
              uk_bank_details: {
                account_name: 'Synthetic payee',
                payment_reference: 'Synthetic payment',
                sort_code: '002233',
                account_number: '00001234',
              },
            },
          },
        });
      });
      cy.wait(['@freshHeader', '@freshDetails']);
      route().should('eq', returnPath);
      cy.get(S.accountHeading).should('contain.text', 'Changed');
      cy.get(S.creditorCard).should('contain.text', 'Test line');
      cy.contains(saved).should('be.visible');
      cy.get(S.saved).find('button').click();
      cy.get(S.saved).should('not.exist');
      cy.get('@saved.all').should('have.length', 1);
    },
  );

  for (const link of ['individual', 'organisation'] as const) {
    it('AC2. should clear obsolete ' + link + ' names when switching types', { tags: buildTags() }, () => {
      const individual = link === 'individual';
      setupCreditorChange({ body: individual ? details : organisation });
      cy.get(S.field(individual ? 'type-organisation' : 'type-individual')).check();
      if (individual) cy.get(S.field('organisation_name')).type('New organisation');
      else {
        cy.get(first).type('New');
        cy.get(S.field('last_name')).type('Example');
      }
      cy.get(S.editSave).click();
      cy.wait('@patch')
        .its('request.body.minor_creditor_details.party_details')
        .should(
          'deep.equal',
          individual
            ? {
                organisation: true,
                individual_details: null,
                organisation_details: { organisation_name: 'New organisation' },
              }
            : {
                organisation: false,
                organisation_details: null,
                individual_details: { title: null, forenames: 'New', surname: 'Example' },
              },
        );
    });
    it(
      'AC2, AC8. should preserve an unchanged legacy number for an unrelated ' + link + ' edit',
      { tags: buildTags() },
      () => {
        setupCreditorChange({ body: { ...(link === 'individual' ? details : organisation), bank: nonUk } });
        cy.get(nonUkNumber).should('have.value', 'ACC-123');
        cy.get(line1).clear().type('Updated address');
        cy.get(S.editSave).click();
        cy.wait('@patch')
          .its('request.body.minor_creditor_details.bank_account_details.non_uk_bank_details')
          .should('deep.equal', {
            account_name: 'Test payee',
            payment_reference: 'Test payment',
            account_number: 'ACC-123',
            bic_or_swift_code: null,
            iban: null,
            bank_name: null,
            branch_code_or_sort_code: null,
          });
        cy.get(nonUkNumber).clear().type('CHANGED');
        cy.get(S.editSave).click();
        cy.contains('Account number must contain 20 numbers or fewer').should('be.visible');
        cy.get('@patch.all').should('have.length', 1);
      },
    );
  }

  for (const bank of [banks.withheldUk, banks.withheldNonUk]) {
    it(
      'AC3. should omit the entire group for withheld ' + bank.type + ' even with an owning-unit grant',
      { tags: buildTags() },
      () => {
        setupCreditorChange({ body: { ...details, bank }, bankUnit: owner });
        cy.contains(permission).should('be.visible');
        cy.contains(bank.type).should('be.visible');
        cy.get(bankType).should('not.exist');
        cy.get(line1).clear().type('Updated address');
        cy.get(S.editSave).click();
        cy.wait('@patch')
          .its('request.body.minor_creditor_details')
          .should('not.have.property', 'bank_account_details');
      },
    );
  }

  for (const bankUnit of [undefined, owner + 1]) {
    it(
      'AC3. should keep explicit None read-only with ' + (bankUnit ? 'another unit’s' : 'no') + ' bank grant',
      { tags: buildTags() },
      () => {
        setupCreditorChange({ body: { ...details, bank: banks.none }, bankUnit });
        cy.contains('None or not applicable').should('be.visible');
        cy.contains(permission).should('be.visible');
        cy.get(bankType + '-uk').should('not.exist');
        cy.get(line1).clear().type('Updated address');
        cy.get(S.editSave).click();
        cy.wait('@patch')
          .its('request.body.minor_creditor_details.bank_account_details')
          .should('deep.equal', noneGroup);
      },
    );
  }

  it(
    'AC3, AC8. should allow adding Non-UK details to an explicit None account with permission in the owning unit',
    { tags: buildTags() },
    () => {
      setupCreditorChange({ body: { ...details, bank: banks.none }, bankUnit: owner });
      cy.get(bankType + '-none').should('be.checked');
      cy.get(bankType + '-non-uk').check();
      cy.get(S.field('non_uk_bank_name_on_account')).type('Test payee');
      cy.get(S.field('non_uk_bank_payment_reference')).type('Test payment');
      cy.get(S.editSave).click();
      cy.wait('@patch')
        .its('request.body.minor_creditor_details.bank_account_details.non_uk_bank_details')
        .should('include', { account_number: null, iban: null, bic_or_swift_code: null });
    },
  );

  it(
    'AC4, AC7, AC8. should focus linked errors for active fields and allow correction without losing input',
    { tags: buildTags() },
    () => {
      setupCreditorChange();
      cy.get(first).clear();
      cy.get(line1).clear().type('X'.repeat(36));
      cy.get(S.field('uk_bank_sort_code')).clear().type('12345');
      cy.get(S.editSave).click();
      cy.get('.govuk-error-summary')
        .should('be.focused')
        .and('contain.text', 'Address line 1 must be 35 characters or fewer')
        .and('contain.text', 'Sort code must only contain 6 numbers');
      cy.injectAxe({ axeCorePath: 'node_modules/axe-core/axe.min.js' });
      cy.checkA11y();
      cy.contains('.govuk-error-summary a', 'Enter minor creditor first name(s)').click();
      cy.get(first).should('be.focused').type('Edited');
      cy.get(line1).should('have.value', 'X'.repeat(36)).type('{backspace}');
      cy.get(bankType + '-none').check();
      cy.contains('Sort code must only contain 6 numbers').should('not.exist');
      cy.get('@patch.all').should('have.length', 0);
      cy.get(S.editSave).click();
      cy.wait('@patch').its('request.body.minor_creditor_details.bank_account_details').should('deep.equal', noneGroup);
    },
  );

  it(
    'AC4, AC6. should focus a failed keyboard Save, keep the edits and reuse the original ETag only on manual retry',
    { tags: buildTags() },
    () => {
      setupCreditorChange();
      cy.get(first).clear().type('Retained');
      tabToSave();
      cy.get(S.editSave).should('be.focused').type('{enter}');
      cy.wait('@patch');
      cy.get(S.editError).should('be.focused').and('be.visible').and('contain.text', 'SAVE-FAILED');
      cy.get(first).should('have.value', 'Retained');
      cy.get('@patch.all').should('have.length', 1);
      cy.get(S.editSave).click();
      cy.wait('@patch').its('request.headers.if-match').should('eq', '"7"');
    },
  );

  it('AC4. should lock editing and submit only once until the pending write settles', { tags: buildTags() }, () => {
    setupCreditorChange();
    let complete: (() => void) | undefined;
    cy.intercept(
      'PATCH',
      api,
      (request) =>
        new Cypress.Promise<void>((resolve) => {
          complete = () => {
            request.reply({ statusCode: 200, body: {} });
            resolve();
          };
        }),
    ).as('pending');
    cy.get(first).clear().type('Pending');
    cy.get(S.editSave).click();
    cy.get('form').should('have.attr', 'inert');
    cy.contains('output', 'Saving Minor creditor details').should('be.visible');
    cy.wrap(null)
      .should(() => expect(complete).to.be.a('function'))
      .then(() => complete!());
    cy.wait('@pending');
    cy.contains(saved).should('be.visible');
    cy.get('@pending.all').should('have.length', 1);
  });

  it(
    'AC2, AC4. should retain a rejected type change and save corrected edits only on manual resubmission',
    { tags: buildTags() },
    () => {
      setupCreditorChange();
      const detail =
        'We could not save your changes. Select Individual to keep the original minor creditor type and save again.';
      cy.intercept('PATCH', api, { statusCode: 200, body: {} }).as('corrected');
      cy.intercept(
        { method: 'PATCH', url: api, times: 1 },
        {
          statusCode: 400,
          headers: { 'content-type': 'application/problem+json' },
          body: { retriable: true, operation_id: 'REJECTED', detail },
        },
      ).as('rejected');
      cy.get(first).clear().type('Retained');
      cy.get(line1).clear().type('Updated address');
      const payment = S.field('uk_bank_payment_reference');
      cy.get(payment).clear().type('Updated payment');
      cy.get(S.field('type-organisation')).check();
      cy.get(S.field('organisation_name')).type('Proposed');
      cy.get(S.editSave).click();
      cy.wait('@rejected').then(({ request }) => {
        expect(request.headers['if-match']).to.eq('"7"');
        expect(request.body.minor_creditor_details.party_details.organisation).to.eq(true);
      });
      route().should('eq', changePath);
      cy.get(S.editError).should('be.focused').and('contain.text', detail).and('contain.text', 'REJECTED');
      cy.get(S.field('organisation_name')).should('have.value', 'Proposed');
      cy.get(line1).should('have.value', 'Updated address');
      cy.get(payment).should('have.value', 'Updated payment');
      cy.contains(saved).should('not.exist');
      const confirm = cy.stub().returns(false);
      cy.on('window:confirm', confirm);
      cy.get(S.editCancel).click();
      cy.wrap(confirm).should('have.been.calledOnceWith', UNSAVED_CHANGES_WARNING);
      cy.get(S.field('type-individual')).check();
      cy.get(first).should('have.value', 'Retained');
      cy.get('@corrected.all').should('have.length', 0);
      cy.get(S.editSave).click();
      cy.wait('@corrected').then(({ request }) => {
        const group = request.body.minor_creditor_details;
        expect(request.headers['if-match']).to.eq('"7"');
        expect(group.party_details.organisation_details).to.eq(null);
        expect(group.party_details.individual_details.forenames).to.eq('Retained');
        expect(group.address_details.address_line_1).to.eq('Updated address');
        expect(group.bank_account_details.uk_bank_details.payment_reference).to.eq('Updated payment');
      });
      cy.contains(saved).should('be.visible');
      route().should('eq', returnPath);
      cy.get('@corrected.all').should('have.length', 1);
    },
  );

  for (const [status, destination] of [
    [400, 'internal-server'],
    [403, 'permission-denied'],
    [409, 'concurrency-failure'],
    [500, 'internal-server'],
  ] as const) {
    it('AC4. should use the existing terminal ' + status + ' destination without replay', { tags: buildTags() }, () => {
      setupCreditorChange();
      cy.intercept('PATCH', api, { statusCode: status, body: { retriable: false, operation_id: 'TERMINAL-SAVE' } }).as(
        'terminal',
      );
      cy.get(S.field('type-organisation')).check();
      cy.get(S.field('organisation_name')).type('Proposed');
      cy.get(S.editSave).click();
      cy.wait('@terminal');
      route().should('include', '/error/' + destination);
      cy.get('@terminal.all').should('have.length', 1);
    });
  }

  it('AC5. should warn on a radio-only change and keep edits on Cancel in the dialog', { tags: buildTags() }, () => {
    setupCreditorChange();
    const confirm = cy.stub().onFirstCall().returns(false).onSecondCall().returns(true);
    cy.on('window:confirm', confirm);
    cy.get(bankType + '-none').check();
    cy.get(S.editCancel).click();
    cy.wrap(confirm).should('have.been.calledOnceWith', UNSAVED_CHANGES_WARNING);
    cy.get(bankType + '-none').should('be.checked');
    cy.get(S.editCancel).click();
    route().should('eq', returnPath);
    cy.get('@patch.all').should('have.length', 0);
  });

  for (const { body, field, label, path, original } of [
    {
      body: { ...details, kind: 'individual' as const, name: { forenames: 'A'.repeat(45), surname: 'Example' } },
      field: first,
      label: 'First names',
      path: 'individual_details.forenames',
      original: 'A'.repeat(45),
    },
    {
      body: { ...details, kind: 'individual' as const, name: { forenames: 'First', surname: 'B'.repeat(45) } },
      field: S.field('last_name'),
      label: 'Last name',
      path: 'individual_details.surname',
      original: 'B'.repeat(45),
    },
    {
      body: { ...organisation, name: { organisationName: 'C'.repeat(60) } },
      field: S.field('organisation_name'),
      label: 'Organisation name',
      path: 'organisation_details.organisation_name',
      original: 'C'.repeat(60),
    },
  ]) {
    it(`AC2, AC7. should preserve long saved ${label} until edited`, { tags: buildTags() }, () => {
      setupCreditorChange({ body });
      cy.get(field).should('have.value', original);
      cy.get(line1).clear().type('Updated address');
      cy.get(S.editSave).click();
      cy.wait('@patch')
        .its('request.body.minor_creditor_details')
        .should('have.nested.property', 'party_details.' + path, original);
      cy.get(S.editError).should('be.visible');
      cy.get(field).type('X');
      cy.get(S.editSave).click();
      cy.contains('.govuk-error-summary a', label + ' must be 40 characters or fewer').should('be.visible');
      cy.get('@patch.all').should('have.length', 1);
    });
  }

  describe('Country autocomplete', () => {
    for (const state of ['editable', 'read-only None']) {
      function openList() {
        setupCreditorChange({ body: state === 'editable' ? details : { ...details, bank: banks.none } });
        cy.get(line1).clear().type('Updated address');
        cy.get(S.country).should('have.value', 'United Kingdom').click();
        cy.get('.autocomplete__menu--visible').should('be.visible');
      }

      it(
        `AC2, AC9. should save on the first click with an open list and ${state} banking`,
        { tags: buildTags() },
        () => {
          openList();
          clickFormAction(S.editSave);
          cy.wait('@patch').its('request.body.minor_creditor_details.address_details.country_id').should('eq', '826');
          cy.get('@patch.all').should('have.length', 1);
        },
      );

      it(`AC5. should warn on the first Cancel with an open list and ${state} banking`, { tags: buildTags() }, () => {
        openList();
        const confirm = cy.stub().returns(false);
        cy.on('window:confirm', confirm);
        clickFormAction(S.editCancel);
        cy.wrap(confirm).should('have.been.calledOnceWith', UNSAVED_CHANGES_WARNING);
        cy.get(line1).should('have.value', 'Updated address');
        cy.get('@patch.all').should('have.length', 0);
      });
    }

    it('AC9. should commit the highlighted country before the first Save', { tags: buildTags() }, () => {
      setupCreditorChange({ body: { ...details, address: { ...details.address, countryId: 999 } } });
      cy.get(S.country).type('United{downArrow}');
      cy.focused().should('have.attr', 'role', 'option');
      clickFormAction(S.editSave);
      cy.wait('@patch').its('request.body.minor_creditor_details.address_details.country_id').should('eq', '826');
    });

    for (const query of ['Uni', 'Unmatched']) {
      it(`AC4, AC9. should reject "${query}" on the first Save`, { tags: buildTags() }, () => {
        setupCreditorChange();
        cy.get(S.country).clear().type(query);
        cy.get('.autocomplete__menu--visible').should('be.visible');
        clickFormAction(S.editSave);
        cy.contains('.govuk-error-summary a', 'Select a country').should('be.visible');
        cy.get('@patch.all').should('have.length', 0);
      });
    }
  });

  it(
    'AC5, AC9. should accept a current country selected with Enter after an invalid choice',
    { tags: buildTags() },
    () => {
      setupCreditorChange({ body: { ...details, address: { ...details.address, countryId: 999, country: 'Old' } } });
      cy.contains('The previously selected country (Old) is no longer available.').should('be.visible');
      cy.get(S.editSave).click();
      cy.contains('.govuk-error-summary a', 'Select a country').click();
      cy.get(S.country).should('be.focused').type('Unmatched');
      cy.get(S.editSave).click();
      cy.get('@patch.all').should('have.length', 0);
      cy.get(S.country).clear().type('United{downArrow}{enter}');
      cy.get(S.editSave).click();
      cy.wait('@patch').its('request.body.minor_creditor_details.address_details.country_id').should('eq', '826');
      cy.contains('no longer available').should('not.exist');
    },
  );

  it(
    'AC5. should focus Return after a failed return and retry navigation without repeating the PATCH',
    { tags: buildTags() },
    () => {
      setupCreditorChange();
      cy.get(first).should('be.visible');
      cy.intercept('PATCH', api, { statusCode: 200, body: {} }).as('save');
      cy.intercept('GET', api + '/header-summary', {
        statusCode: 503,
        body: { retriable: true, operation_id: 'RETURN' },
      }).as('returnHeader');
      cy.get(S.editSave).click();
      cy.wait('@save');
      cy.get('#account-editor-return').should('be.focused');
      cy.intercept('GET', api + '/header-summary', {
        body: { ...header, businessUnitId: owner },
        headers: { ETag: '"7"' },
      });
      cy.press(Cypress.Keyboard.Keys.ENTER);
      route().should('eq', returnPath);
      cy.get(S.creditorCard).should('be.visible');
      cy.get('@save.all').should('have.length', 1);
    },
  );

  for (const release of [false, 'unresolved'] as const) {
    it('AC1. should block direct entry with release flag ' + release, { tags: buildTags() }, () => {
      setupCreditorChange({ release });
      cy.get('form').should('not.exist');
      cy.get('@editorHeader.all').should('have.length', 0);
      cy.get('@editorDetails.all').should('have.length', 0);
    });
  }

  it(
    'AC3. should show the real denial page and return to the originating tab for maintenance elsewhere',
    { tags: buildTags() },
    () => {
      setupCreditorChange({ maintenance: owner + 1 });
      cy.get(S.changeReturn).should('have.text', 'Go back').click();
      route().should('eq', returnPath);
      cy.get(S.creditorCard).should('be.visible');
    },
  );
});
