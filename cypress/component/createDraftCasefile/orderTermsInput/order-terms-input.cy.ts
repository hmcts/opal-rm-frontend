import { Router } from '@angular/router';
import { GENERIC_HTTP_ERROR_MESSAGE } from '@hmcts/opal-frontend-common/interceptors/http-error/constants';
import { of, Subject } from 'rxjs';
import { CasesCreateCasefileComponent } from 'src/app/flows/cases/cases-create-casefile/cases-create-casefile.component';
import type { ICasesCreateCasefileOrderTerm } from 'src/app/flows/cases/cases-create-casefile/interfaces/cases-create-casefile-order-term.interface';
import { CASES_CREATE_CASEFILE_ROUTING_PATHS as PATHS } from 'src/app/flows/cases/cases-create-casefile/routing/constants/cases-create-casefile-routing-paths.constant';
import type { CasesCreateCasefileCreditorAssignment } from 'src/app/flows/cases/cases-create-casefile/types/cases-create-casefile-creditor-assignment.type';
import type { IOpalMaintenanceResultDetail } from 'src/app/flows/services/opal-maintenance-service/interfaces/opal-maintenance-result-detail.interface';
import { mapOrderTermParameters } from 'src/app/flows/cases/cases-create-casefile/cases-create-casefile-order-terms-input/utils/cases-create-casefile-order-term-metadata';
import { orderTermPresentation } from 'src/app/flows/cases/cases-create-casefile/cases-create-casefile-order-terms-input/utils/cases-create-casefile-order-term-presentation';
import { CASES_CREATE_CASEFILE_ORDER_TERM_LOOKUP_MOCK } from 'src/app/flows/cases/cases-create-casefile/cases-create-casefile-order-terms-input/mocks/cases-create-casefile-order-term-lookup.mock';
import { CreateCasefileSelectors as S } from '../../../shared/selectors/create-casefile.selectors';
import {
  ERROR_SUMMARY_TITLE,
  UNSAVED_CHANGES_WARNING,
} from '../../../shared/constants/create-casefile-test-copy.constant';
import { setupOrderTerms, type OrderTermsStore } from '../orderTerms/setup/order-terms.setup';
import { ORDER_TERMS_INPUT_MOCK as M } from './mocks/order-terms-input.mock';
import { ORDER_TERMS_INPUT_COPY } from './constants/order-terms-input-copy.constant';

const buildTags = (): string[] => ['@JIRA-STORY:PO-9807', '@JIRA-EPIC:PO-6506', '@JIRA-LABEL:create-draft-casefile'];
const inputPath = (id = 'MAT') => PATHS.children.orderTermsInput + '/' + id;
const openInput = (id = 'MAT') => setupOrderTerms({ savedId: id, initialChild: inputPath(id) });
const openControls = (seedValidControls = false) =>
  setupOrderTerms({
    shell: true,
    savedId: 'MAT',
    initialChild: inputPath(),
    detailSource: of(structuredClone(M.allControls)),
    draftDetail: M.allControls,
    draftValues: seedValidControls ? { ...structuredClone(M.controlValues), lookup: '' } : undefined,
  });
const matPresentation = orderTermPresentation({
  resultId: M.mat.result_id,
  title: M.mat.result_title,
  fields: mapOrderTermParameters(M.mat.result_parameters),
});
const childPresentation = orderTermPresentation({
  resultId: M.child.result_id,
  title: M.child.result_title,
  fields: mapOrderTermParameters(M.child.result_parameters),
});
const allControlsPresentation = orderTermPresentation({
  resultId: M.allControls.result_id,
  title: M.allControls.result_title,
  fields: mapOrderTermParameters(M.allControls.result_parameters).map((field) =>
    field.lookup ? { ...field, options: [...CASES_CREATE_CASEFILE_ORDER_TERM_LOOKUP_MOCK] } : field,
  ),
});
const assertTerms = (
  parameters: ICasesCreateCasefileOrderTerm['parameters'],
  creditor: CasesCreateCasefileCreditorAssignment | null = null,
  presentation = matPresentation,
) =>
  cy
    .get<OrderTermsStore>('@casesCreateCasefileStore')
    .then((store) =>
      expect(store.orderTerms()).to.deep.equal([{ termId: 1, resultId: 'MAT', parameters, creditor, presentation }]),
    );
const dateText = (date: Date) =>
  `${String(date.getDate()).padStart(2, '0')}/${String(date.getMonth() + 1).padStart(2, '0')}/${date.getFullYear()}`;
const fillControls = () => {
  cy.get(S.orderTermsInput.shortText).type('Valid');
  cy.get(S.orderTermsInput.longText).type('Synthetic long text');
  cy.get(S.orderTermsInput.integer).type('3');
  cy.get(S.orderTermsInput.radioOption).check();
  cy.get(S.orderTermsInput.select).select('x');
  cy.get(S.orderTermsInput.checkbox).focus();
  cy.press(Cypress.Keyboard.Keys.SPACE);
};

const path = (child: string) => '/' + PATHS.root + '/' + child;
const assertSelection = () =>
  cy.get<Router>('@angularRouter').its('url').should('eq', path(PATHS.children.orderTermsSelect));
const exactInlineError = (field: string, message: string) =>
  cy.get(S.orderTermsInput.fieldError(field)).should(($error) => {
    expect(
      $error
        .text()
        .replace(/^\s*Error:\s*/, '')
        .trim(),
    ).to.eq(message);
  });

describe('Order term input', () => {
  beforeEach(() => cy.viewport(1280, 900));
  it('AC1, AC3. should preserve typed Order Terms text casing when accepting the term', { tags: buildTags() }, () => {
    setupOrderTerms({
      savedId: 'MAT',
      initialChild: inputPath(),
      detailSource: of(structuredClone(M.allControls)),
      draftDetail: M.allControls,
      draftValues: M.controlValues,
    });

    cy.get(S.orderTermsInput.shortText).clear().type('MiXeD').should('have.value', 'MiXeD');
    cy.get(S.orderTermsInput.longText).clear().type('Mixed order term').should('have.value', 'Mixed order term');
    cy.get(S.orderTermsInput.continueButton).click();

    cy.get<OrderTermsStore>('@casesCreateCasefileStore').then((store) => {
      expect(store.orderTerms()).to.have.length(1);
      expect(store.orderTerms()[0].parameters).to.include({ short_text: 'MiXeD', long_text: 'Mixed order term' });
    });
  });

  it(
    'AC1, AC3. should render documented metadata from HTTP and save signed amounts and checkbox labels',
    { tags: buildTags() },
    () => {
      cy.intercept('GET', '**/opal-maintenance-service/results/MAT', { statusCode: 200, body: M.documented }).as(
        'documentedResult',
      );
      setupOrderTerms({ shell: true, savedId: 'MAT', initialChild: inputPath(), detailHttp: true });
      cy.wait('@documentedResult');
      cy.get(S.orderTermsInput.frequency).should('contain.text', 'Weekly').find('input, select').should('not.exist');
      cy.get(S.orderTermsInput.documentedDetails).should('have.prop', 'tagName', 'TEXTAREA');
      cy.get(S.orderTermsInput.amount).type('-0.10');
      cy.get(S.orderTermsInput.termsFirst).focus();
      cy.press(Cypress.Keyboard.Keys.SPACE);
      cy.get(S.orderTermsInput.termsSecond).check();
      cy.get(S.orderTermsInput.continueButton).click();
      cy.get(S.errorSummaryLinks).contains('Select no more than 1').click();
      cy.get(S.orderTermsInput.termsFirst).should('be.focused');
      cy.get(S.orderTermsInput.termsFieldset).should('contain.text', 'Expiry terms');
      cy.injectAxe({ axeCorePath: 'node_modules/axe-core/axe.min.js' });
      cy.checkA11y();
      cy.screenshot('po-9807-documented-checkbox-validation');
      cy.get(S.orderTermsInput.termsSecond).uncheck();
      cy.get(S.orderTermsInput.continueButton).click();
      assertTerms(
        { Amount: '-0.10', Terms: ['A & B'] },
        null,
        orderTermPresentation({
          resultId: 'MAT',
          title: M.documented.result_title,
          fields: mapOrderTermParameters(M.documented.result_parameters),
        }),
      );
    },
  );

  it('AC1, AC2, AC3, AC4. should accept a metadata term locally and go to Creditor', { tags: buildTags() }, () => {
    setupOrderTerms({
      shell: true,
      savedId: 'MAT',
      initialChild: PATHS.children.orderTermsInput + '/MAT',
      draftValues: structuredClone(M.valid),
    });
    cy.get(S.orderTermsInput.frequency).should('contain.text', 'Weekly').find('input, select').should('not.exist');
    cy.screenshot('po-9807-mat');
    cy.get(S.orderTermsInput.amount).clear().type('25.1');
    cy.get(S.orderTermsInput.continueButton).click();
    cy.get<Router>('@angularRouter').its('url').should('eq', '/cases/create-casefile/order-terms/creditor');
    cy.screenshot('po-9807-creditor');
    cy.get<OrderTermsStore>('@casesCreateCasefileStore').then((store) => {
      expect(store.orderTerms()).to.deep.equal([
        {
          termId: 1,
          resultId: 'MAT',
          parameters: { amount: '25.10' },
          creditor: null,
          presentation: matPresentation,
        },
      ]);
      expect(store.orderTermDraft()).to.eq(null);
      expect(store.pendingOrderTermResultId()).to.eq(null);
    });
  });
  it(
    'AC3. should preserve valid inputs and focus the first erroneous field from summary',
    { tags: buildTags() },
    () => {
      setupOrderTerms({
        shell: true,
        savedId: 'MAT',
        initialChild: PATHS.children.orderTermsInput + '/MAT',
        draftValues: structuredClone(M.invalid),
      });
      cy.get(S.orderTermsInput.continueButton).click();
      cy.get(S.errorSummary).should('be.focused').and('contain.text', ERROR_SUMMARY_TITLE);
      cy.get(S.errorSummary).should('contain.text', ORDER_TERMS_INPUT_COPY.expiryInvalid);
      cy.screenshot('po-9807-mat-errors');
      cy.get(S.errorSummaryLinks).first().should('have.text', ORDER_TERMS_INPUT_COPY.numeric).click();
      cy.get(S.orderTermsInput.amount).should('be.focused').and('have.value', 'abc');
      cy.get(S.orderTermsInput.arrears).should('have.value', '12.30');
      cy.get<OrderTermsStore>('@casesCreateCasefileStore').then((store) =>
        expect(store.orderTerms()).to.deep.equal([]),
      );
    },
  );
  for (const confirmed of [false, true]) {
    it(`AC4. should ${confirmed ? 'discard' : 'retain'} a cancelled draft`, { tags: buildTags() }, () => {
      setupOrderTerms({ savedId: 'MAT', initialChild: PATHS.children.orderTermsInput + '/MAT' });
      cy.get(S.orderTermsInput.amount).type('10');
      cy.get<OrderTermsStore>('@casesCreateCasefileStore').then((store) => expect(store.unsavedChanges()).to.eq(true));
      cy.on('window:confirm', (message) => {
        expect(message).to.eq(UNSAVED_CHANGES_WARNING);
        return confirmed;
      });
      cy.get(S.orderTermsInput.cancel).click();
      cy.get<OrderTermsStore>('@casesCreateCasefileStore').should((store) => {
        expect(store.orderTerms()).to.deep.equal([]);
        expect(store.orderTermDraft() === null).to.eq(confirmed);
      });
      if (!confirmed) cy.get(S.orderTermsInput.amount).should('have.value', '10');
      else cy.get(S.orderTerms.select).should('have.value', 'MAT');
    });
  }
  it('AC2. should keep Selection and its title until usable detail arrives', { tags: buildTags() }, () => {
    const detail = new Subject<IOpalMaintenanceResultDetail | null>();
    setupOrderTerms({ detailSource: detail });
    cy.get(S.orderTerms.select).select('MAT');
    cy.get(S.orderTerms.continueButton).click();
    cy.get(S.orderTermsInput.amount).should('not.exist');
    cy.title().should('eq', 'OPAL - What type of order are you adding?');
    cy.then(() => detail.next(structuredClone(M.mat)));
    cy.get(S.orderTermsInput.amount).should('be.visible');
    cy.title().should('eq', 'OPAL - Maintenance');
  });
  it('AC5. should follow metadata keyboard order and skip read-only frequency', { tags: buildTags() }, () => {
    setupOrderTerms({ savedId: 'MAT', initialChild: PATHS.children.orderTermsInput + '/MAT' });
    cy.get(S.orderTermsInput.amount).focus();
    cy.press(Cypress.Keyboard.Keys.TAB);
    cy.get(S.orderTermsInput.expiry).should('be.focused');
    cy.get(S.orderTermsInput.frequency).find('input, select, button').should('not.exist');
  });
  for (const validation of [false, true]) {
    it(`AC5. should detect no Axe violations with validation=${validation}`, { tags: buildTags() }, () => {
      setupOrderTerms({ shell: true, savedId: 'MCHILD', initialChild: PATHS.children.orderTermsInput + '/MCHILD' });
      if (validation) cy.get(S.orderTermsInput.continueButton).click();
      cy.injectAxe({ axeCorePath: 'node_modules/axe-core/axe.min.js' });
      cy.checkA11y();
      cy.screenshot(validation ? 'po-9807-mchild-errors' : 'po-9807-mchild');
    });
  }
  it('AC1. should render metadata labels, hints and complete options in metadata order', { tags: buildTags() }, () => {
    setupOrderTerms({
      shell: true,
      savedId: 'MAT',
      initialChild: inputPath(),
      detailSource: of(structuredClone(M.allControls)),
    });
    cy.get(S.orderTerms.heading).should('have.text', 'MAT - Synthetic controls');
    for (const [field, label] of [
      ['short_text', 'Short text'],
      ['long_text', 'Long text'],
      ['count', 'Count'],
      ['menu', 'Menu'],
      ['lookup-autocomplete', 'Lookup'],
      ['confirm', 'Confirm'],
    ]) {
      cy.get(S.orderTermsInput.fieldLabel(field)).should(($label) => expect($label.text().trim()).to.eq(label));
    }
    cy.get(S.orderTermsInput.radio)
      .find('legend')
      .should(($legend) => expect($legend.text().trim()).to.eq('Choice'));
    cy.get(S.orderTermsInput.radioOptions).then((options) =>
      expect([...options].map((option) => (option as HTMLInputElement).value)).to.deep.equal(['a', 'b']),
    );
    cy.get(S.orderTermsInput.radioLabels).then((labels) =>
      expect([...labels].map((label) => label.textContent?.trim())).to.deep.equal(['Option A', 'Option B']),
    );
    cy.get(S.orderTermsInput.select)
      .find('option')
      .then((options) =>
        expect([...options].map((option) => [option.value, option.text.trim()])).to.deep.equal([
          ['', ''],
          ['x', 'Option X'],
        ]),
      );
    cy.get(S.orderTermsInput.fieldHint('lookup')).should(($hint) =>
      expect($hint.text().trim()).to.eq('Choose a synthetic option'),
    );
    const selectors = [
      S.orderTermsInput.shortText,
      S.orderTermsInput.longText,
      S.orderTermsInput.integer,
      S.orderTermsInput.radioOption,
      S.orderTermsInput.select,
      S.orderTermsInput.autocomplete,
      S.orderTermsInput.checkbox,
    ];
    const expectedIds = selectors.map((selector) => selector.slice(1));
    cy.get(S.orderTermsInput.controls).should(($controls) => {
      const renderedIds = [...$controls].map((control) => control.id).filter((id) => expectedIds.includes(id));
      expect(renderedIds).to.deep.equal(expectedIds);
    });
    cy.get(S.orderTermsInput.autocomplete).type('Example');
    cy.get(S.orderTermsInput.autocompleteOptions).then((options) =>
      expect([...options].map((option) => option.textContent?.trim())).to.deep.equal(['Example A', 'Example B']),
    );
  });

  for (const scenario of M.controlValidation) {
    it(
      `AC1, AC3. should enforce the metadata constraint for ${scenario.field}='${scenario.value}'`,
      { tags: buildTags() },
      () => {
        setupOrderTerms({
          savedId: 'MAT',
          initialChild: inputPath(),
          detailSource: of(structuredClone(M.allControls)),
          draftDetail: M.allControls,
          draftValues: { ...M.controlValues, [scenario.field]: scenario.value },
        });
        cy.get(S.orderTermsInput.continueButton).click();
        cy.get(S.errorSummary).should('be.focused');
        exactInlineError(scenario.field, scenario.error);
        cy.get(S.errorSummaryLinks).should('have.length', 1).and('have.text', scenario.error).click();
        cy.get(S.orderTermsInput.field(scenario.field)).should('be.focused');
        cy.get<OrderTermsStore>('@casesCreateCasefileStore').then((store) =>
          expect(store.orderTerms()).to.deep.equal([]),
        );
      },
    );
  }

  for (const scenario of M.validation) {
    it(
      `AC3, EMAC1, EMAC1a. should link the exact ${scenario.field} error for '${scenario.value}'`,
      { tags: buildTags() },
      () => {
        cy.clock(new Date(2026, 9, 1, 12).getTime(), ['Date']);
        const child = scenario.field.startsWith('child_');
        const detail = child ? M.child : M.requiredExpiry;
        const valid = child ? M.completeChild : M.completeMat;
        const values = { ...valid, [scenario.field]: scenario.value };
        setupOrderTerms({
          shell: true,
          savedId: detail.result_id,
          initialChild: inputPath(detail.result_id),
          detailSource: of(structuredClone(detail)),
          draftDetail: detail,
          draftValues: values,
        });
        cy.get(S.orderTermsInput.continueButton).click();
        cy.get<Router>('@angularRouter')
          .its('url')
          .should('eq', path(inputPath(detail.result_id)));
        cy.get(S.errorSummary).should('be.focused').and('contain.text', ERROR_SUMMARY_TITLE);
        exactInlineError(scenario.field, scenario.error);
        cy.get(S.errorSummaryLinks).should('have.length', 1).and('have.text', scenario.error).focus();
        cy.press(Cypress.Keyboard.Keys.ENTER);
        cy.get(S.orderTermsInput.field(scenario.field)).should('be.focused').and('have.value', scenario.value);
        const retained = scenario.field === 'amount' ? 'arrears' : 'amount';
        cy.get(S.orderTermsInput.field(retained)).should('have.value', values[retained]);
        cy.get<OrderTermsStore>('@casesCreateCasefileStore').then((store) => {
          expect(store.orderTerms()).to.deep.equal([]);
          expect(store.orderTermDraft()?.values).to.include(values);
        });
      },
    );
  }

  for (const scenario of M.unsupportedParameters) {
    it(
      `AC2. should reject ${scenario.name}, retain the draft and retry without generating controls`,
      { tags: buildTags() },
      () => {
        let attempts = 0;
        cy.intercept('GET', '**/opal-maintenance-service/results/MAT', (request) => {
          attempts++;
          const body = attempts === 1 ? { ...M.mat, result_parameters: scenario.parameters } : M.mat;
          request.reply({ statusCode: 200, body });
        }).as('detail');
        setupOrderTerms({ shell: true, savedId: 'MAT', detailHttp: true, draftValues: structuredClone(M.completeMat) });
        cy.get(S.orderTerms.continueButton).click();
        cy.wait('@detail');
        assertSelection();
        cy.get(S.orderTermsInput.form).should('not.exist');
        cy.get(S.orderTermsInput.controls).should('not.exist');
        cy.get(S.globalErrorBanner).should('have.length', 1).and('contain.text', GENERIC_HTTP_ERROR_MESSAGE);
        cy.get<OrderTermsStore>('@casesCreateCasefileStore').then((store) => {
          expect(store.orderTermDraft()?.values).to.deep.equal(M.completeMat);
          expect(store.orderTerms()).to.deep.equal([]);
        });
        cy.get(S.orderTerms.continueButton).focus();
        cy.press(Cypress.Keyboard.Keys.SPACE);
        cy.wait('@detail');
        cy.get(S.orderTermsInput.amount).should('have.value', M.completeMat.amount);
        cy.get(S.orderTermsInput.expiry).should('have.value', M.completeMat.expiry_date);
        cy.get(S.orderTermsInput.arrears).should('have.value', M.completeMat.arrears);
        cy.get('@detail.all').should('have.length', 2);
      },
    );
  }

  it(
    'AC2. should retain compatible values through HTTP failure and drop removed or changed controls on retry',
    { tags: buildTags() },
    () => {
      let attempts = 0;
      cy.intercept('GET', '**/opal-maintenance-service/results/MAT', (request) =>
        request.reply(++attempts === 1 ? { statusCode: 503, body: M.problem } : { body: M.changedMetadata }),
      ).as('detail');
      setupOrderTerms({ shell: true, savedId: 'MAT', detailHttp: true, draftValues: structuredClone(M.completeMat) });
      cy.get(S.orderTerms.continueButton).click();
      cy.wait('@detail');
      cy.get(S.globalErrorBanner).should('contain.text', M.problem.operation_id);
      cy.get(S.orderTermsInput.form).should('not.exist');
      cy.get<OrderTermsStore>('@casesCreateCasefileStore').then((store) =>
        expect(store.orderTermDraft()?.values).to.deep.equal(M.completeMat),
      );
      cy.get(S.orderTerms.continueButton).focus();
      cy.press(Cypress.Keyboard.Keys.SPACE);
      cy.wait('@detail');
      cy.get(S.orderTermsInput.amount).should('have.value', M.completeMat.amount);
      cy.get(S.orderTermsInput.arrears).should('have.value', '');
      cy.get(S.orderTermsInput.expiry).should('not.exist');
      cy.get('@detail.all').should('have.length', 2);
      cy.get<OrderTermsStore>('@casesCreateCasefileStore').then((store) => {
        expect(store.orderTermDraft()?.values).to.deep.equal({ amount: M.completeMat.amount });
        expect(store.orderTerms()).to.deep.equal([]);
      });
    },
  );

  for (const frequency of ['', 'Every decade']) {
    it(
      `AC2. should refuse inherited frequency '${frequency}' without activating an editable frequency`,
      { tags: buildTags() },
      () => {
        setupOrderTerms({ shell: true, savedId: 'MAT', draftValues: structuredClone(M.completeMat) });
        cy.get<OrderTermsStore>('@casesCreateCasefileStore').then((store) =>
          store.setOrderDetails({ ...store.orderDetails()!, paymentFrequency: frequency as 'Weekly' }),
        );
        cy.get(S.orderTerms.continueButton).click();
        cy.get('@getResult').should('have.been.calledOnceWithExactly', 'MAT');
        assertSelection();
        cy.get(S.orderTermsInput.form).should('not.exist');
        cy.get(S.globalErrorBanner).should('contain.text', GENERIC_HTTP_ERROR_MESSAGE);
        cy.get<OrderTermsStore>('@casesCreateCasefileStore').then((store) =>
          expect(store.orderTermDraft()?.values).to.deep.equal(M.completeMat),
        );
        cy.get<OrderTermsStore>('@casesCreateCasefileStore').then((store) =>
          store.setOrderDetails({ ...store.orderDetails()!, paymentFrequency: 'Weekly' }),
        );
        cy.get(S.orderTerms.continueButton).click();
        cy.get(S.orderTermsInput.frequency).should('contain.text', 'Weekly').find('input, select').should('not.exist');
        cy.get(S.orderTermsInput.amount).should('have.value', M.completeMat.amount);
      },
    );
  }

  it('AC4. should accept canonical dates and money without any Draft Casefile write', { tags: buildTags() }, () => {
    const write = cy.spy().as('draftWrite');
    cy.intercept({ method: '+(POST|PUT|PATCH|DELETE)', url: /\/draft-casefiles(?:[/?#]|$)/ }, write);
    setupOrderTerms({ savedId: 'MAT', initialChild: inputPath(), draftValues: structuredClone(M.completeMat) });
    cy.get(S.orderTermsInput.amount).clear().type('25.1');
    cy.get(S.orderTermsInput.continueButton).click();
    cy.get<Router>('@angularRouter').its('url').should('eq', path(PATHS.children.orderTermCreditor));
    assertTerms({ amount: '25.10', expiry_date: '2027-03-31', arrears: '4.50' });
    cy.get<OrderTermsStore>('@casesCreateCasefileStore').then((store) => {
      expect(store.orderTermDraft()).to.eq(null);
    });
    cy.get('@draftWrite').should('not.have.been.called');
  });

  it('AC5. should tab through every generated control and activate Continue by keyboard', { tags: buildTags() }, () => {
    setupOrderTerms({
      savedId: 'MAT',
      initialChild: inputPath(),
      detailSource: of(structuredClone(M.allControls)),
      draftDetail: M.allControls,
      draftValues: structuredClone(M.controlValues),
      initialDraftDirty: false,
    });
    cy.get(S.orderTermsInput.shortText).focus();
    for (const selector of [
      S.orderTermsInput.longText,
      S.orderTermsInput.integer,
      S.orderTermsInput.radioOption,
      S.orderTermsInput.select,
      S.orderTermsInput.autocomplete,
      S.orderTermsInput.checkbox,
      S.orderTermsInput.continueButton,
      S.orderTermsInput.cancel,
    ]) {
      cy.press(Cypress.Keyboard.Keys.TAB);
      cy.get(selector).should('be.focused');
    }
    cy.get(S.orderTermsInput.cancel).should('have.css', 'outline-style', 'solid');
    cy.get(S.orderTermsInput.continueButton).focus().type('{enter}');
    cy.get<Router>('@angularRouter').its('url').should('eq', path(PATHS.children.orderTermCreditor));
    cy.get<OrderTermsStore>('@casesCreateCasefileStore').then((store) =>
      expect(store.orderTerms()[0].parameters).to.include({
        count: 3,
        choice: 'a',
        lookup: 'example_a',
        confirm: true,
      }),
    );
  });

  it('AC4, RGAC1. should retain the entire draft after keyboard Cancel is declined', { tags: buildTags() }, () => {
    setupOrderTerms({ savedId: 'MAT', initialChild: inputPath(), draftValues: structuredClone(M.completeMat) });
    const confirmation = cy.stub().as('confirmation').returns(false);
    cy.on('window:confirm', confirmation);
    cy.get(S.orderTermsInput.cancel).focus();
    cy.press(Cypress.Keyboard.Keys.ENTER);
    cy.get('@confirmation').should('have.been.calledOnceWithExactly', UNSAVED_CHANGES_WARNING);
    cy.get<Router>('@angularRouter').its('url').should('eq', path(inputPath()));
    cy.get<OrderTermsStore>('@casesCreateCasefileStore').then((store) => {
      expect(store.orderTermDraft()?.values).to.deep.equal(M.completeMat);
      expect(store.orderTerms()).to.deep.equal([]);
    });
  });

  it('RGAC3. should cancel the real beforeunload event while retaining entered values', { tags: buildTags() }, () => {
    setupOrderTerms({ savedId: 'MAT', initialChild: inputPath(), draftValues: structuredClone(M.completeMat) });
    cy.window().then((window) => {
      const event = new window.Event('beforeunload', { cancelable: true });
      expect(window.dispatchEvent(event)).to.eq(false);
      expect(event.defaultPrevented).to.eq(true);
    });
    cy.get(S.orderTermsInput.amount).should('have.value', M.completeMat.amount);
    cy.get<OrderTermsStore>('@casesCreateCasefileStore').then((store) =>
      expect(store.orderTermDraft()?.values).to.deep.equal(M.completeMat),
    );
  });
});

describe('Order term input regressions', () => {
  beforeEach(() => cy.viewport(1280, 900));
  it('AC3. should omit optional expiry and arrears and accept zero amount', { tags: buildTags() }, () => {
    openInput();
    cy.get(S.orderTermsInput.amount).type('0');
    cy.get(S.orderTermsInput.continueButton).click();
    assertTerms({ amount: '0.00' });
  });

  it(
    'AC3. should require child fields in metadata order and accept only a past birth date',
    { tags: buildTags() },
    () => {
      openInput('MCHILD');
      cy.get(S.orderTermsInput.continueButton).click();
      cy.get(S.errorSummaryLinks).then((links) =>
        expect([...links].map((link) => link.textContent?.trim())).to.deep.equal([
          'Enter child’s name',
          'Enter child’s date of birth',
          ORDER_TERMS_INPUT_COPY.amountRequired,
        ]),
      );
      cy.get(S.orderTermsInput.childName).type(M.childValid.child_name);
      cy.get(S.orderTermsInput.childBirth).type(dateText(new Date()));
      cy.get(S.orderTermsInput.amount).type(M.childValid.amount);
      cy.get(S.orderTermsInput.continueButton).click();
      cy.get(S.errorSummaryLinks).should('have.text', ORDER_TERMS_INPUT_COPY.birthPast);
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      cy.get(S.orderTermsInput.childBirth).clear().type(dateText(yesterday));
      cy.get(S.orderTermsInput.continueButton).click();
      cy.get<OrderTermsStore>('@casesCreateCasefileStore').then((store) =>
        expect(store.orderTerms()).to.deep.equal([
          {
            termId: 1,
            resultId: 'MCHILD',
            parameters: {
              child_name: M.childValid.child_name,
              child_date_of_birth: `${yesterday.getFullYear()}-${String(yesterday.getMonth() + 1).padStart(2, '0')}-${String(yesterday.getDate()).padStart(2, '0')}`,
              amount: '20.00',
            },
            creditor: null,
            presentation: childPresentation,
          },
        ]),
      );
    },
  );

  it('AC4. should accept a duplicate submit only once', { tags: buildTags() }, () => {
    openInput();
    cy.get(S.orderTermsInput.amount).type('10');
    cy.get(S.orderTermsInput.form).then((form) => {
      form[0].dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
      form[0].dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    assertTerms({ amount: '10.00' });
  });

  it('AC4. should preserve an accepted term when cancelling a second draft', { tags: buildTags() }, () => {
    openInput();
    cy.get(S.orderTermsInput.amount).type('10');
    cy.get(S.orderTermsInput.continueButton).click();
    cy.get(S.creditor.applicant).check();
    cy.get(S.creditor.continueButton).click();
    cy.get(S.orderTerms.add).click();
    cy.get(S.orderTerms.select).select('MAT');
    cy.get(S.orderTerms.continueButton).click();
    cy.get(S.orderTermsInput.amount).type('20');
    cy.on('window:confirm', () => true);
    cy.get(S.orderTermsInput.cancel).click();
    assertTerms({ amount: '10.00' }, { type: 'applicant' });
  });

  it('AC2. should announce failed detail in the real shell and allow keyboard retry', { tags: buildTags() }, () => {
    setupOrderTerms({ shell: true, savedId: 'MAT', detailSource: of(null) });
    cy.get('@getResult').then((aliased) =>
      (aliased as unknown as sinon.SinonStub).onSecondCall().returns(of(structuredClone(M.mat))),
    );
    cy.get(S.orderTerms.continueButton).click();
    cy.get('@getResult').should('have.been.calledOnce');
    cy.get(S.globalErrorBanner).should('have.length', 1).and('be.visible');
    cy.get(S.liveAnnouncement).should('contain.text', 'You can try again.').and('have.attr', 'aria-atomic', 'true');
    cy.get(S.orderTerms.continueButton).should('be.focused').and('not.be.disabled');
    cy.get(S.orderTerms.select).should('have.value', 'MAT');
    cy.get<OrderTermsStore>('@casesCreateCasefileStore').then((store) => {
      expect(store.pendingOrderTermResultId()).to.eq('MAT');
      expect(store.orderTermDraft()).to.eq(null);
    });
    const keydown = cy.spy().as('retryKeydown');
    const activation = cy.spy().as('retryActivation');
    cy.get(S.orderTerms.continueButton).then((button) => {
      button[0].addEventListener('keydown', keydown);
      button[0].addEventListener('click', activation);
    });
    cy.press(Cypress.Keyboard.Keys.SPACE);
    cy.get('@retryKeydown').should('have.been.calledWithMatch', { key: ' ', isTrusted: true });
    cy.get('@retryActivation').should('have.been.calledOnce').and('have.been.calledWithMatch', { isTrusted: true });
    cy.get(S.orderTermsInput.amount).should('be.visible');
  });

  it('AC1. should load metadata from the Result detail endpoint', { tags: buildTags() }, () => {
    cy.intercept('GET', '**/opal-maintenance-service/results/MAT', { statusCode: 200, body: M.mat }).as('resultDetail');
    setupOrderTerms({ savedId: 'MAT', detailHttp: true });
    cy.get(S.orderTerms.continueButton).click();
    cy.wait('@resultDetail').its('request.method').should('eq', 'GET');
    cy.get(S.orderTerms.heading).should('have.text', `${M.mat.result_id} - ${M.mat.result_title}`);
    cy.get(S.orderTermsInput.amount).should('be.visible');
    cy.get(S.orderTerms.back).click();
    cy.get(S.orderTerms.select).should('have.value', 'MAT');
    cy.get(S.orderTerms.continueButton).click();
    cy.get(S.orderTerms.heading).should('have.text', `${M.mat.result_id} - ${M.mat.result_title}`);
    cy.get(S.orderTermsInput.amount).should('be.visible');
    cy.get('@resultDetail.all').should('have.length', 1);
  });

  it('AC2. should retain selection when the backend has no Result and allow retry', { tags: buildTags() }, () => {
    cy.intercept('GET', '**/opal-maintenance-service/results/MAT', { statusCode: 404, body: M.problem }).as(
      'missingResult',
    );
    setupOrderTerms({ shell: true, savedId: 'MAT', detailHttp: true });
    cy.get(S.orderTerms.continueButton).click();
    cy.wait('@missingResult');
    cy.get(S.globalErrorBanner).should('be.visible');
    cy.get(S.orderTerms.select).should('have.value', 'MAT');
    cy.get('@missingResult.all').should('have.length', 1);
    cy.intercept('GET', '**/opal-maintenance-service/results/MAT', { statusCode: 200, body: M.mat }).as(
      'availableResult',
    );
    cy.get(S.orderTerms.continueButton).click();
    cy.wait('@availableResult');
    cy.get('@availableResult.all').should('have.length', 1);
    cy.get(S.orderTermsInput.amount).should('be.visible');
  });

  for (const confirmed of [false, true]) {
    it(
      `AC4. should ${confirmed ? 'leave' : 'stay'} after changing selection following a failed detail lookup`,
      { tags: buildTags() },
      () => {
        cy.intercept('GET', '**/opal-maintenance-service/results/MAT', { statusCode: 404, body: M.problem }).as(
          'missingResult',
        );
        setupOrderTerms({ shell: true, savedId: 'MAT', detailHttp: true });
        cy.get(S.orderTerms.continueButton).click();
        cy.wait('@missingResult');
        cy.get(S.globalErrorBanner).should('be.visible');
        cy.get(S.orderTerms.select).select('MCHILD');
        const confirm = cy.stub().as('cancelConfirmation').returns(confirmed);
        cy.on('window:confirm', confirm);
        cy.get(S.orderTerms.cancel).click();
        cy.get('@cancelConfirmation').should('have.been.calledOnce');
        if (confirmed) cy.get(S.orderTerms.add).should('be.visible');
        else cy.get(S.orderTerms.select).should('have.value', 'MCHILD');
      },
    );
  }

  it('AC2. should render the shared HTTP problem literally with correlation and retry', { tags: buildTags() }, () => {
    let attempts = 0;
    cy.intercept('GET', '**/opal-maintenance-service/results/MAT', (request) =>
      request.reply(++attempts === 1 ? { statusCode: 503, body: M.problem } : { body: M.mat }),
    ).as('detail');
    setupOrderTerms({ shell: true, savedId: 'MAT', detailHttp: true });
    cy.get(S.orderTerms.continueButton).click();
    cy.get('@getResult').should('have.been.calledOnce');
    cy.wait('@detail');
    cy.get(S.globalErrorBanner)
      .should('have.length', 1)
      .and('contain.text', M.problem.title)
      .and('contain.text', M.problem.detail)
      .and('contain.text', M.problem.operation_id)
      .find('strong, img')
      .should('not.exist');
    cy.get(S.liveAnnouncement).should('contain.text', M.problem.operation_id).and('have.attr', 'aria-atomic', 'true');
    cy.get(S.orderTerms.continueButton).should('be.focused');
    cy.injectAxe({ axeCorePath: 'node_modules/axe-core/axe.min.js' });
    cy.checkA11y();
    cy.get(S.orderTerms.continueButton).click();
    cy.wait('@detail');
    cy.get(S.orderTermsInput.amount).should('be.visible');
    cy.get('@getResult').should('have.been.calledTwice');
    cy.get('@detail.all').should('have.length', 2);
  });

  it(
    'AC1, AC3, AC5. should validate every required control and accept canonical keyboard selections',
    { tags: buildTags() },
    () => {
      openControls();
      cy.get(S.orderTermsInput.continueButton).click();
      cy.get(S.errorSummaryLinks).then((links) =>
        expect([...links].map((link) => link.textContent?.trim())).to.deep.equal(M.controlErrors),
      );
      cy.get(S.orderTermsInput.inlineErrors).should('have.length', 6);
      fillControls();
      cy.get(S.orderTermsInput.autocomplete).type('Example');
      cy.get(S.orderTermsInput.autocompleteOptions).should('have.length', 2);
      cy.get(S.orderTermsInput.autocomplete).type('{downarrow}{enter}');
      cy.get<OrderTermsStore>('@casesCreateCasefileStore').should((store) =>
        expect(store.orderTermDraft()?.values['lookup']).to.eq('example_a'),
      );
      cy.get(S.orderTermsInput.continueButton).click();
      assertTerms(
        {
          short_text: 'Valid',
          long_text: 'Synthetic long text',
          count: 3,
          choice: 'a',
          menu: 'x',
          lookup: 'example_a',
          confirm: true,
        },
        null,
        allControlsPresentation,
      );
    },
  );

  it('AC3. should accept a matching autocomplete label on blur and store its option ID', { tags: buildTags() }, () => {
    openControls(true);
    cy.get(S.orderTermsInput.shortText).should('have.value', M.controlValues.short_text);
    cy.get(S.orderTermsInput.longText).should('have.value', M.controlValues.long_text);
    cy.get(S.orderTermsInput.integer).should('have.value', M.controlValues.count);
    cy.get(S.orderTermsInput.radioOption).should('be.checked').and('have.value', M.controlValues.choice);
    cy.get(S.orderTermsInput.select).should('have.value', M.controlValues.menu);
    cy.get(S.orderTermsInput.checkbox).should('be.checked');
    cy.get(S.orderTermsInput.autocomplete).should('have.value', '');
    cy.get<OrderTermsStore>('@casesCreateCasefileStore').then((store) => {
      expect(store.orderTermDraft()?.values['lookup']).to.eq('');
      expect(store.orderTerms()).to.deep.equal([]);
    });
    cy.get(S.orderTermsInput.autocomplete).type('Example A').blur();
    cy.get<OrderTermsStore>('@casesCreateCasefileStore').should((store) =>
      expect(store.orderTermDraft()?.values['lookup']).to.eq('example_a'),
    );
    cy.get(S.orderTermsInput.continueButton).click();
    cy.get<OrderTermsStore>('@casesCreateCasefileStore').then((store) =>
      expect(store.orderTerms()[0].parameters['lookup']).to.eq('example_a'),
    );
  });

  it('AC5. should focus the first radio from a keyboard activated summary link', { tags: buildTags() }, () => {
    openControls();
    cy.get(S.orderTermsInput.continueButton).click();
    cy.get(S.errorSummaryLinks).contains('Select choice').focus();
    cy.press(Cypress.Keyboard.Keys.ENTER);
    cy.get(S.orderTermsInput.radioOption).should('be.focused');
  });

  it('AC5. should link checkbox errors and hints to existing IDs and toggle with Space', { tags: buildTags() }, () => {
    const detail = structuredClone(M.allControls);
    const parameters = JSON.parse(detail.result_parameters!);
    parameters.at(-1).hint = 'Confirm the synthetic entry';
    detail.result_parameters = JSON.stringify(parameters);
    setupOrderTerms({ shell: true, savedId: 'MAT', initialChild: inputPath(), detailSource: of(detail) });
    cy.get(S.orderTermsInput.continueButton).click();
    cy.get(S.errorSummaryLinks).contains('Select confirm').click();
    cy.get(S.orderTermsInput.checkbox).should('be.focused');
    cy.press(Cypress.Keyboard.Keys.SPACE);
    cy.get(S.orderTermsInput.checkbox).should('be.checked');
    cy.get(S.orderTermsInput.checkboxFieldset)
      .invoke('attr', 'aria-describedby')
      .then((ids) => {
        expect(ids).to.be.a('string').and.not.be.empty;
        cy.document().then((document) =>
          ids!.split(' ').forEach((id) => expect(document.getElementById(id), id).not.to.eq(null)),
        );
      });
  });

  it('AC1. should render metadata text and preserve plain autocomplete labels', { tags: buildTags() }, () => {
    cy.window().then((window) => cy.stub(window, 'alert').as('metadataAlert'));
    setupOrderTerms({
      shell: true,
      savedId: 'MAT',
      initialChild: inputPath(),
      detailSource: of(structuredClone(M.literal)),
    });
    cy.get(S.orderTerms.heading).should('have.text', `${M.literal.result_id} - ${M.literal.result_title}`);
    cy.get(S.orderTermsInput.shortText).should('be.visible');
    cy.get(S.orderTermsInput.shortTextLabel)
      .invoke('text')
      .should((text) => expect(text.trim()).to.eq(M.literal.result_title));
    cy.get(S.orderTermsInput.shortTextHint)
      .invoke('text')
      .should((text) => expect(text.trim()).to.eq(M.literal.result_title));
    cy.get(S.orderTermsInput.autocomplete).type('synthetic');
    cy.get(S.orderTermsInput.autocompleteOptions).should('contain.text', M.autocompleteLabels[0]);
    cy.get(S.orderTermsInput.autocompleteOptions).contains(M.autocompleteLabels[0]).click();
    cy.get(S.orderTermsInput.autocomplete).should('have.value', M.autocompleteLabels[0]);
    cy.get<OrderTermsStore>('@casesCreateCasefileStore').should((store) =>
      expect(store.orderTermDraft()?.values['lookup']).to.eq('literal'),
    );
    cy.get(S.orderTermsInput.autocomplete).clear().type(M.autocompleteLabels[1]).blur();
    cy.get(S.orderTermsInput.autocomplete).should('have.value', M.autocompleteLabels[1]);
    cy.get<OrderTermsStore>('@casesCreateCasefileStore').should((store) =>
      expect(store.orderTermDraft()?.values['lookup']).to.eq('event'),
    );
    cy.get(S.orderTermsInput.metadataMarkup).should('not.exist');
    cy.get('@metadataAlert').should('not.have.been.called');
  });

  it(
    'AC1. should display the latest frequency without copying it to draft or accepted parameters',
    { tags: buildTags() },
    () => {
      setupOrderTerms({ savedId: 'MAT', initialChild: inputPath(), draftValues: { amount: '5' } });
      cy.get<OrderTermsStore>('@casesCreateCasefileStore').then((store) =>
        store.setOrderDetails({ ...store.orderDetails()!, paymentFrequency: 'Monthly' }),
      );
      cy.get(S.orderTermsInput.frequency).should('contain.text', 'Monthly');
      cy.get<OrderTermsStore>('@casesCreateCasefileStore').then((store) =>
        expect(store.orderTermDraft()?.values).not.to.have.property('frequency'),
      );
      cy.get(S.orderTermsInput.continueButton).click();
      assertTerms({ amount: '5.00' });
    },
  );

  for (const confirmed of [false, true]) {
    it(`AC4. should ${confirmed ? 'clear' : 'retain'} input state on external departure`, { tags: buildTags() }, () => {
      openInput();
      cy.get(S.orderTermsInput.amount).type('10');
      cy.get<CasesCreateCasefileComponent>('@journeyComponent').then((component) =>
        expect(component.handleBeforeUnload()).to.eq(false),
      );
      cy.on('window:confirm', () => confirmed);
      cy.get<Router>('@angularRouter').then((router) => router.navigateByUrl('/order-terms-test-external'));
      cy.get<OrderTermsStore>('@casesCreateCasefileStore').then((store) =>
        expect(store.orderTermDraft() === null).to.eq(confirmed),
      );
      if (!confirmed) cy.get(S.orderTermsInput.amount).should('have.value', '10');
    });
  }

  it('AC4. should protect accepted terms from reload', { tags: buildTags() }, () => {
    setupOrderTerms({ savedId: 'MAT', initialChild: inputPath(), draftValues: { amount: '10' } });
    cy.get(S.orderTermsInput.continueButton).click();
    assertTerms({ amount: '10.00' });
    cy.get<CasesCreateCasefileComponent>('@journeyComponent').then((component) =>
      expect(component.handleBeforeUnload()).to.eq(false),
    );
  });

  it('AC5. should reflow Creditor at 320 CSS pixels', { tags: buildTags() }, () => {
    cy.viewport(320, 900);
    setupOrderTerms({ shell: true, savedId: 'MAT', initialChild: inputPath(), draftValues: { amount: '10' } });
    cy.get(S.orderTermsInput.continueButton).click();
    cy.get(S.creditor.applicant).should('exist').and('be.enabled');
    cy.get(S.creditor.continueButton).should('be.visible');
    cy.document().should((document) =>
      expect(document.documentElement.scrollWidth).to.be.at.most(document.documentElement.clientWidth),
    );
    cy.screenshot('po-9807-creditor-320');
  });

  for (const id of ['MAT', 'MCHILD']) {
    it(`AC5. should reflow ${id} validation at 320 CSS pixels`, { tags: buildTags() }, () => {
      cy.viewport(320, 900);
      setupOrderTerms({ shell: true, savedId: id, initialChild: inputPath(id) });
      cy.get(S.orderTermsInput.continueButton).click();
      cy.document().should((document) =>
        expect(document.documentElement.scrollWidth).to.be.at.most(document.documentElement.clientWidth),
      );
      cy.screenshot('po-9807-' + id.toLowerCase() + '-320-errors');
    });
  }

  for (const validation of [false, true]) {
    it(
      `AC5. should detect no Axe violations for all controls with validation=${validation}`,
      { tags: buildTags() },
      () => {
        openControls();
        if (validation) cy.get(S.orderTermsInput.continueButton).click();
        cy.injectAxe({ axeCorePath: 'node_modules/axe-core/axe.min.js' });
        cy.checkA11y();
        cy.screenshot(validation ? 'po-9807-all-controls-errors' : 'po-9807-all-controls');
      },
    );
  }
});

describe('Database order-term metadata', () => {
  for (const id of ['MAT', 'MCHILD', 'MLUMP'] as const) {
    it(`AC1, AC3. should submit the supplied ${id} database metadata`, { tags: buildTags() }, () => {
      cy.clock(new Date(2026, 9, 1, 12).getTime(), ['Date']);
      cy.intercept('GET', `**/opal-maintenance-service/results/${id}`, { statusCode: 200, body: M.database[id] }).as(
        'databaseResult',
      );
      setupOrderTerms({
        shell: true,
        savedId: id,
        initialChild: inputPath(id),
        detailHttp: true,
        draftDetail: M.database[id],
        draftValues: structuredClone(M.databaseValues[id]),
      });
      cy.wait('@databaseResult');
      cy.get(S.orderTermsInput.form).should('be.visible');
      if (id !== 'MLUMP')
        cy.get(S.orderTermsInput.frequency).should('contain.text', 'Weekly').find('input, select').should('not.exist');
      cy.get(S.orderTermsInput.continueButton).click();
      cy.get<Router>('@angularRouter').its('url').should('eq', '/cases/create-casefile/order-terms/creditor');
      cy.get<OrderTermsStore>('@casesCreateCasefileStore').then((store) => {
        const term = store.orderTerms()[0];
        expect(term.resultId).to.equal(id);
        expect(term.parameters['Amount']).to.equal('12.30');
        expect(term.parameters).not.to.have.property('Frequency');
        if (id === 'MCHILD') expect(term.parameters).not.to.have.property('ChildDOB');
      });
    });
  }

  it('AC3, AC5. should enforce expiry and birth-date permissions with accessible errors', { tags: buildTags() }, () => {
    cy.clock(new Date(2026, 9, 1, 12).getTime(), ['Date']);
    setupOrderTerms({
      shell: true,
      savedId: 'MCHILD',
      initialChild: inputPath('MCHILD'),
      detailSource: of(M.database['MCHILD']),
      draftDetail: M.database['MCHILD'],
      draftValues: structuredClone(M.databaseValues.MCHILD),
    });
    cy.get(S.orderTermsInput.databaseExpiry).clear();
    cy.get(S.orderTermsInput.continueButton).click();
    cy.get(S.errorSummaryLinks).contains('Enter expiry date');
    cy.get(S.orderTermsInput.databaseExpiry).type('30/09/2026');
    cy.get(S.orderTermsInput.databaseChildBirth).type('02/10/2026');
    cy.get(S.orderTermsInput.continueButton).click();
    cy.get(S.errorSummaryLinks).contains('Expiry date must be today or in the future').click();
    cy.get(S.orderTermsInput.databaseExpiry).should('be.focused');
    cy.get(S.errorSummaryLinks).contains("Child's date of birth must be in the past or today");
    cy.injectAxe({ axeCorePath: 'node_modules/axe-core/axe.min.js' });
    cy.checkA11y();
    cy.screenshot('po-9807-database-date-validation');
    cy.get(S.orderTermsInput.databaseExpiry).clear().type('01/10/2026');
    cy.get(S.orderTermsInput.databaseChildBirth).clear().type('01/10/2026');
    cy.get(S.orderTermsInput.continueButton).click();
    cy.get<OrderTermsStore>('@casesCreateCasefileStore').then((store) => {
      expect(store.orderTerms()[0].parameters['ChildDOB']).to.equal('2026-10-01');
      expect(store.orderTerms()[0].parameters['Expiry']).to.equal('2026-10-01');
    });
  });
});
