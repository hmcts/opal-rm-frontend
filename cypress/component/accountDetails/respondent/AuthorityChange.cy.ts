import { UNSAVED_CHANGES_WARNING } from '../../../shared/constants/create-casefile-test-copy.constant';
import { RespondentAccountDetailsSelectors as S } from '../../../shared/selectors/respondent-account-details.selectors';
import { RESPONDENT_ACCOUNT_HEADER_MOCK as header } from 'src/app/flows/cases/services/opal-maintenance-service/mocks/opal-maintenance-respondent-account.mock';
import type { RespondentAccountAuthority } from 'src/app/flows/cases/services/opal-maintenance-service/interfaces/opal-maintenance-respondent-authority.interface';
import { RESPONDENT_AUTHORITY_MOCKS as mocks } from 'src/app/flows/cases/services/opal-maintenance-service/mocks/opal-maintenance-respondent-authority.mock';
import {
  accountPath,
  detailsPath,
  interceptAccountRead,
  setupRespondentOverview,
} from './setup/respondent-overview.setup';
import { authorityList } from './mocks/authority-change.mock';

const tags = () => ['@JIRA-STORY:PO-11767', '@JIRA-EPIC:PO-6507', '@JIRA-LABEL:release-1c-rm-account-details'];
const editor = accountPath + '/authority/change';
const tab = detailsPath + '#authority';
const lookup = '/opal-maintenance-service/major-creditors*';
const account = '/opal-maintenance-service/respondent-accounts/' + header.respondentAccountId;
const invalid = 'Select a current central authority or remove the selection';
const saved = 'Central authority details updated.';
const alternative = '0456 - Alternative Authority';

// Use one screen position for both events so a collapsing list cannot move the action out from under the pointer.
function clickAction(selector: string): void {
  cy.get(selector)
    .should('be.visible')
    .then(async ([action]) => {
      action.scrollIntoView({ block: 'nearest' });
      const view = action.ownerDocument.defaultView!;
      // Cypress masks window.frameElement. Use the matching frame to include runner scaling and offsets.
      const frame = Array.from(view.parent.document.querySelectorAll('iframe'))
        .find((item) => item.contentWindow === view)!
        .getBoundingClientRect();
      const bounds = action.getBoundingClientRect();
      const x = frame.left + ((bounds.left + bounds.width / 2) * frame.width) / view.innerWidth;
      const y = frame.top + ((bounds.top + bounds.height / 2) * frame.height) / view.innerHeight;
      const mouse = (type: string) =>
        Cypress.automation('remote:debugger:protocol', {
          command: 'Input.dispatchMouseEvent',
          params: { type, x, y, button: 'left', clickCount: 1 },
        });
      await mouse('mouseMoved');
      await mouse('mousePressed');
      const pressed = action.getBoundingClientRect();
      await mouse('mouseReleased');
      // The GOV.UK button depresses by its 2px shadow while held.
      expect(pressed.top, 'action position during click').to.be.closeTo(bounds.top, 2);
    });
}

describe('PO-11767 Change Central authority details', () => {
  const open = (unit = header.businessUnitId) => {
    setupRespondentOverview(editor, true, { view: true, maintenance: 'owning', unit });
    cy.wait(['@accountHeader', '@accountAuthority', '@options']);
    cy.get(S.authorityChooser).should('be.visible');
  };
  beforeEach(() => {
    interceptAccountRead('header-summary', { body: header, headers: { ETag: '"11"' } });
    interceptAccountRead('authority', { body: mocks.populated, headers: { ETag: '"12"' } });
    cy.intercept('GET', lookup, { body: { count: 2, refData: authorityList } }).as('options');
    cy.intercept('PATCH', account, { statusCode: 204 }).as('patchAuthority');
  });

  it(
    'AC1, AC3, AC6. admits one Header, loads only the owning list and focuses the accessible form',
    { tags: tags() },
    () => {
      cy.intercept('GET', '**/countries*', { statusCode: 500 }).as('countries');
      cy.intercept('GET', '**/at-a-glance', { statusCode: 500 }).as('summary');
      const unit = 9;
      interceptAccountRead('header-summary', { body: { ...header, businessUnitId: unit }, headers: { ETag: '"11"' } });
      cy.intercept('GET', lookup, {
        delay: 400,
        body: { count: 2, refData: authorityList.map((item) => ({ ...item, business_unit_id: unit })) },
      }).as('ownList');
      setupRespondentOverview(editor, true, { view: true, maintenance: 'owning', unit });
      cy.contains('output', 'Loading Central authority details').should('be.visible');
      cy.wait('@ownList')
        .its('request.query')
        .should('deep.equal', { business_unit_id: '9', central_authority: 'true', active: 'true' });
      cy.get(S.authorityChooser).should('have.value', '0123 - Synthetic Central Authority');
      cy.get('main h1').should('have.length', 1).and('be.focused').and('have.text', 'Central authority details');
      cy.get('main h2').should('have.length', 2);
      cy.get('@accountHeader.all').should('have.length', 1);
      cy.get('@countries.all').should('have.length', 0);
      cy.get('@summary.all').should('have.length', 0);
      cy.injectAxe({ axeCorePath: 'node_modules/axe-core/axe.min.js' });
      cy.checkA11y();
      for (const selector of [S.authorityRemo, S.authorityReference, S.authorityChooser, S.saveAuthority]) {
        cy.press(Cypress.Keyboard.Keys.TAB);
        cy.get(selector).should('be.focused');
      }
      cy.focused().type('{enter}');
      cy.wait('@patchAuthority').then(({ request }) => {
        expect(request.headers['if-match']).to.eq('"12"');
        expect(request.headers['business-unit-id']).to.eq('9');
        expect(request.body).to.deep.equal({
          authority: { central_authority_id: '301', remo_reference: 'SYN-REMO-001', ca_reference: 'SYN-CA-002' },
        });
      });
      cy.get(S.authorityCard).should('be.visible');
      cy.contains(saved).should('be.visible');
    },
  );

  it(
    'AC2, AC5. persists selection, explicit removal and independent reference clears across re-entry',
    { tags: tags() },
    () => {
      let current: RespondentAccountAuthority = mocks.none;
      interceptAccountRead('authority', (req) => req.reply({ body: current, headers: { ETag: '"12"' } }));
      cy.intercept('PATCH', account, (req) => {
        const group = req.body.authority;
        const item = authorityList.find((row) => String(row.major_creditor_id) === group.central_authority_id);
        current = {
          respondentAccountId: header.respondentAccountId,
          authority: {
            ...(item
              ? { centralAuthorityId: item.major_creditor_id, centralAuthorityName: item.name }
              : { centralAuthorityId: null }),
            remoReference: group.remo_reference,
            centralAuthorityReference: group.ca_reference,
          },
        };
        req.reply({ statusCode: 204 });
      }).as('persist');
      open();
      cy.get(S.authorityRemo).type('remo-1');
      cy.get(S.authorityReference).type('ca-2');
      cy.get(S.authorityChooser).type('Alternative');
      cy.contains('[role=option]', 'Alternative Authority').click();
      function saveSelection(choice: string | null, remo: string | null, reference: string | null) {
        cy.get(S.saveAuthority).click();
        cy.wait('@persist')
          .its('request.body')
          .should('deep.equal', {
            authority: { central_authority_id: choice, remo_reference: remo, ca_reference: reference },
          });
        cy.get('@respondentRouter').its('url').should('eq', tab);
        cy.get(S.authorityCard).should('be.visible');
        cy.contains(saved).should('be.visible');
      }
      function reopen() {
        cy.get(S.authorityChange).click();
        cy.wait('@options');
        cy.get(S.authorityReference).should('have.value', 'CA-2');
        cy.get(S.authorityRemo).should('have.value', 'REMO-1');
      }
      saveSelection('302', 'REMO-1', 'CA-2');
      cy.get(S.authorityCard).should('contain.text', 'Alternative Authority');
      reopen();
      cy.get(S.authorityChooser).clear();
      saveSelection(null, 'REMO-1', 'CA-2');
      cy.get(S.authorityCard).find('dd .govuk-visually-hidden').should('have.length', 3);
      reopen();
      cy.get(S.authorityRemo).clear();
      cy.get(S.authorityReference).clear();
      saveSelection(null, null, null);
      cy.get('@persist.all').should('have.length', 3);
      cy.get('@options.all').should('have.length', 3);
    },
  );

  it(
    'AC2. Escape dismisses a highlighted authority without adding it to a reference-only save',
    { tags: tags() },
    () => {
      interceptAccountRead('authority', { body: mocks.none, headers: { ETag: '"12"' } });
      open();
      cy.get(S.authorityRemo).type('REF-ONLY');
      cy.press(Cypress.Keyboard.Keys.TAB);
      cy.press(Cypress.Keyboard.Keys.TAB);
      cy.get(S.authorityChooser).should('be.focused');
      cy.focused().type('{downarrow}');
      cy.contains('[role=option]', 'Synthetic Central Authority').should('be.focused');
      cy.focused().type('{esc}');
      cy.get(S.authorityChooser).should('have.value', '').and('have.attr', 'aria-expanded', 'false');
      cy.press(Cypress.Keyboard.Keys.TAB);
      cy.get(S.saveAuthority).should('be.focused').type('{enter}');
      cy.wait('@patchAuthority').its('request.body.authority').should('deep.equal', {
        central_authority_id: null,
        remo_reference: 'REF-ONLY',
        ca_reference: null,
      });
    },
  );

  function enterChoice(match: 'highlighted option' | 'exact label'): void {
    cy.get(S.authorityChooser)
      .clear()
      .type(match === 'exact label' ? alternative : 'Alternative');
    if (match === 'highlighted option') {
      cy.focused().type('{downarrow}');
      cy.contains('[role=option]', alternative).should('be.focused');
    }
  }

  for (const match of ['highlighted option', 'exact label'] as const) {
    it('AC2, AC7. Tab confirms the ' + match + ' before saving', { tags: tags() }, () => {
      open();
      enterChoice(match);
      cy.press(Cypress.Keyboard.Keys.TAB);
      cy.get(S.authorityChooser).should('have.value', alternative);
      cy.get(S.saveAuthority).should('be.focused').type('{enter}');
      cy.wait('@patchAuthority').its('request.body.authority.central_authority_id').should('eq', '302');
      cy.contains(saved).should('be.visible');
    });
  }

  for (const initial of ['populated', 'none'] as const) {
    const openEditor = () => {
      interceptAccountRead('authority', { body: mocks[initial], headers: { ETag: '"12"' } });
      open();
    };

    for (const match of ['highlighted option', 'exact label'] as const) {
      it(`AC2, AC7. one click saves the ${match} from ${initial}`, { tags: tags() }, () => {
        openEditor();
        enterChoice(match);
        clickAction(S.saveAuthority);
        cy.wait('@patchAuthority').its('request.body.authority.central_authority_id').should('eq', '302');
        cy.contains(saved).should('be.visible');
        cy.get('@patchAuthority.all').should('have.length', 1);
      });
    }

    it(`AC5. one click on Cancel warns with a highlighted option from ${initial}`, { tags: tags() }, () => {
      openEditor();
      cy.window().then((win) => {
        cy.stub(win, 'confirm').as('confirm').returns(false);
      });
      enterChoice('highlighted option');
      clickAction(S.authorityCancel);
      cy.get('@confirm').should('have.been.calledOnceWithExactly', UNSAVED_CHANGES_WARNING);
      cy.get(S.authorityChooser).should('have.value', alternative);
      cy.get('@patchAuthority.all').should('have.length', 0);
    });

    for (const text of ['Alternative', 'NOTKNOWN']) {
      it(`AC4, AC7. one click rejects unconfirmed "${text}" from ${initial}`, { tags: tags() }, () => {
        openEditor();
        cy.get(S.authorityChooser).clear().type(text);
        clickAction(S.saveAuthority);
        cy.get('.govuk-error-summary').should('be.focused').and('contain.text', invalid);
        cy.get(S.authorityChooser).should('have.value', text);
        cy.get('@patchAuthority.all').should('have.length', 0);
      });
    }

    it(
      'AC5, AC7. preserves unmatched text and dirty state from ' + initial + ' until deliberate correction',
      { tags: tags() },
      () => {
        openEditor();
        cy.get(S.authorityChooser).clear().type('NOTKNOWN');
        cy.press(Cypress.Keyboard.Keys.TAB);
        cy.get(S.saveAuthority).click();
        cy.get('.govuk-error-summary').should('be.focused').contains('a', invalid).click();
        cy.get(S.authorityChooser).should('be.focused').and('have.value', 'NOTKNOWN');
        cy.get(S.saveAuthority).click();
        cy.get('@patchAuthority.all').should('have.length', 0);
        cy.window().then((win) => {
          const confirm = cy.stub(win, 'confirm').as('confirm');
          confirm.onFirstCall().returns(false);
          confirm.onSecondCall().returns(true);
        });
        cy.get(S.authorityCancel).click();
        cy.get('@confirm').should('have.been.calledOnceWithExactly', UNSAVED_CHANGES_WARNING);
        cy.get(S.authorityChooser).should('have.value', 'NOTKNOWN');
        cy.get(S.authorityCancel).click();
        cy.get(S.authorityCard).should('be.visible');
      },
    );
  }

  it('AC2, AC7. retains the unavailable item and requires a deliberate valid selection', { tags: tags() }, () => {
    cy.intercept('GET', lookup, { body: { count: 1, refData: authorityList.slice(1) } }).as('options');
    open();
    cy.get(S.authorityChooser).should('have.value', 'Synthetic Central Authority (unavailable)');
    cy.get(S.authorityReference).type('9');
    cy.get(S.saveAuthority).click();
    cy.contains(invalid).should('be.visible');
    cy.get(S.authorityChooser).clear().type('Synthetic');
    cy.contains('[role=option]', '(unavailable)').click();
    cy.get(S.saveAuthority).click();
    cy.get('@patchAuthority.all').should('have.length', 0);
    cy.get(S.authorityChooser).clear().type('Alternative{downarrow}{enter}');
    cy.get(S.saveAuthority).click();
    cy.wait('@patchAuthority').its('request.body.authority.central_authority_id').should('eq', '302');
  });

  it('AC4. stops setup on an unavailable list and offers Cancel without a write', { tags: tags() }, () => {
    cy.intercept('GET', lookup, { statusCode: 503, body: { retriable: true, operation_id: 'SYN-LIST' } }).as(
      'listError',
    );
    setupRespondentOverview(editor, true, { view: true, maintenance: 'owning' });
    cy.wait('@listError');
    cy.get(S.authoritySaveError).should('contain.text', 'SYN-LIST');
    cy.get(S.saveAuthority).should('not.exist');
    cy.contains('main a', 'Cancel').click();
    cy.get(S.authorityCard).should('be.visible');
    cy.get('@patchAuthority.all').should('have.length', 0);
  });

  for (const status of [409, 503]) {
    it(
      'AC4, AC6. keeps the edit after retryable ' + status + ' and requires manual resubmission',
      { tags: tags() },
      () => {
        cy.intercept(
          { method: 'PATCH', pathname: account, times: 1 },
          { statusCode: status, body: { retriable: true, operation_id: 'SYN-SAVE' } },
        ).as('recoverable');
        open();
        cy.get(S.authorityReference).clear().type('RETAIN');
        cy.press(Cypress.Keyboard.Keys.TAB);
        cy.press(Cypress.Keyboard.Keys.TAB);
        cy.get(S.saveAuthority).should('be.focused');
        cy.focused().type('{enter}');
        cy.wait('@recoverable');
        cy.get(S.authoritySaveError).should('be.focused').and('contain.text', 'SYN-SAVE');
        cy.get(S.authorityReference).should('have.value', 'RETAIN');
        cy.get('@patchAuthority.all').should('have.length', 0);
        cy.get(S.saveAuthority).click();
        cy.wait('@patchAuthority');
        cy.contains(saved).should('be.visible');
      },
    );
  }

  for (const [status, path] of [
    [409, 'concurrency-failure'],
    [403, 'permission-denied'],
    [500, 'internal-server'],
  ] as const) {
    it('AC4. redirects once on terminal ' + status + ' without a dirty warning', { tags: tags() }, () => {
      cy.intercept('PATCH', account, {
        statusCode: status,
        body: { retriable: false, operation_id: 'SYN-TERMINAL' },
      }).as('terminal');
      open();
      cy.window().then((win) => cy.stub(win, 'confirm').as('confirm'));
      cy.get(S.authorityReference).type('X');
      cy.get(S.saveAuthority).click();
      cy.wait('@terminal');
      cy.get('@respondentRouter')
        .its('url')
        .should('eq', '/error/' + path);
      cy.get('@confirm').should('not.have.been.called');
      cy.get('@terminal.all').should('have.length', 1);
    });
  }

  it('AC5, AC6. retries Return after a failed fresh Header without repeating the write', { tags: tags() }, () => {
    open();
    cy.intercept(
      { method: 'GET', pathname: account + '/header-summary', times: 2 },
      { statusCode: 503, body: { retriable: true, operation_id: 'SYN-RETURN' } },
    ).as('failedReturn');
    cy.get(S.saveAuthority).click();
    cy.wait(['@patchAuthority', '@failedReturn', '@failedReturn']);
    cy.contains(saved).should('be.visible');
    cy.get(S.respondentChangeReturn).should('be.focused');
    cy.press(Cypress.Keyboard.Keys.ENTER);
    cy.get(S.authorityCard).should('be.visible');
    cy.get('@patchAuthority.all').should('have.length', 1);
  });

  it('AC3. refuses direct editing with only another unit’s maintenance permission', { tags: tags() }, () => {
    setupRespondentOverview(editor, true, { view: true, maintenance: 'elsewhere' });
    cy.contains('main a', 'Go back').should('have.attr', 'href', tab);
    cy.get('@accountAuthority.all').should('have.length', 0);
    cy.get('@options.all').should('have.length', 0);
    cy.get('@patchAuthority.all').should('have.length', 0);
    cy.contains('main a', 'Go back').click();
    cy.get(S.authorityCard).should('be.visible');
  });

  it('AC4, AC7. keeps a typo correctable after a confirmed replacement and blur', { tags: tags() }, () => {
    open();
    cy.get(S.authorityChooser).clear().type('Alternative');
    cy.contains('[role=option]', 'Alternative Authority').click();
    cy.get(S.authorityChooser).clear().type('UNKNOWN');
    cy.press(Cypress.Keyboard.Keys.TAB);
    cy.get(S.saveAuthority).click();
    cy.contains(invalid).should('be.visible');
    cy.get('.govuk-error-summary a').click();
    cy.get(S.authorityChooser).should('be.focused').and('have.value', 'UNKNOWN');
    cy.get('@patchAuthority.all').should('have.length', 0);
  });
});
