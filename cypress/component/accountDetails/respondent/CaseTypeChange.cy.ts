import type { Router } from '@angular/router';
import {
  RESPONDENT_ACCOUNT_AT_A_GLANCE_MOCK as summary,
  RESPONDENT_ACCOUNT_HEADER_MOCK as header,
} from 'src/app/flows/services/opal-maintenance-service/mocks/opal-maintenance-respondent-account.mock';
import { RESPONDENT_AUTHORITY_MOCKS as authorities } from 'src/app/flows/services/opal-maintenance-service/mocks/opal-maintenance-respondent-authority.mock';
import { UNSAVED_CHANGES_WARNING } from '../../../shared/constants/create-casefile-test-copy.constant';
import { RespondentAccountDetailsSelectors as S } from '../../../shared/selectors/respondent-account-details.selectors';
import { pressDashboardEnter as pressNativeEnter } from '../../../support/utils/press-dashboard-enter';
import { clickFormAction } from '../../../support/utils/click-form-action';
import {
  accountPath,
  detailsPath,
  interceptAccountRead,
  setupRespondentOverview,
  tabToFirstAccountControl,
} from './setup/respondent-overview.setup';

const buildTags = () => ['@JIRA-STORY:PO-11770', '@JIRA-EPIC:PO-6507', '@JIRA-LABEL:release-1c-rm-account-details'];
const editor = accountPath + '/case-type/change';
const denied = editor + '/permission-denied';
const account = '/opal-maintenance-service/respondent-accounts/' + header.respondentAccountId;
const access = { view: true, maintenance: 'owning', unit: 9 } as const;
const saved = 'Case type updated.';
const noWrite = () => cy.get('@patchType.all').should('have.length', 0);
const routeIs = (url: string) => cy.get('@respondentRouter').its('url').should('eq', url);
const goToAction = () => {
  cy.get(S.moreActions).click();
  cy.get(S.changeCaseType).click();
};
const checkUnload = (dirty: boolean) =>
  cy.window().then((win) => {
    const event = new win.Event('beforeunload', { cancelable: true });
    win.dispatchEvent(event);
    expect(event.defaultPrevented).to.eq(dirty);
  });
const audit = () => {
  cy.injectAxe({ axeCorePath: 'node_modules/axe-core/axe.min.js' });
  cy.checkA11y();
};

interface Scenario {
  choice?: typeof header.caseType;
  fromDetails?: boolean;
  failure?: number;
  terminal?: boolean;
  returnFailures?: number;
  summaryFailure?: boolean;
  stale?: boolean;
  hold?: Promise<void>;
  admission?: Promise<void>;
  setupFailure?: boolean;
}

function mockAccount(options: Scenario = {}) {
  const current = {
    ...header,
    businessUnitId: access.unit,
    caseType: options.choice === undefined ? header.caseType : options.choice,
  };
  let version = options.fromDetails ? 6 : 7;
  let headerReads = 0;
  let writes = 0;
  let returnFailures = options.returnFailures ?? 0;
  let summaryReads = 0;
  const unavailable = { statusCode: 503, body: { retriable: true, operation_id: 'SYN-READ' } };
  interceptAccountRead('header-summary', async (request) => {
    headerReads++;
    if (options.fromDetails && headerReads === 2) version = 7;
    if (options.setupFailure && headerReads > 1 && headerReads <= 3) return request.reply(unavailable);
    if (version === 7 && options.admission) await options.admission;
    if (version === 8 && returnFailures > 0) {
      returnFailures--;
      return request.reply(unavailable);
    }
    request.reply({ body: { ...current, version: String(version) }, headers: { ETag: '"' + version + '"' } });
  });
  interceptAccountRead('at-a-glance', (request) => {
    if (options.summaryFailure) return request.reply(unavailable);
    const tag = options.stale && summaryReads++ === 0 ? 6 : version;
    request.reply({ body: { ...summary, version: String(tag) }, headers: { ETag: '"' + tag + '"' } });
  });
  interceptAccountRead('authority', { body: authorities.populated, headers: { ETag: '"8"' } });
  cy.intercept({ method: 'PATCH', pathname: account }, async (request) => {
    writes++;
    if (options.hold) await options.hold;
    if (writes === 1 && options.failure) {
      return request.reply({
        statusCode: options.failure,
        body: { retriable: !options.terminal, operation_id: 'SYN-WRITE' },
      });
    }
    current.caseType = request.body.case_type;
    version = 8;
    request.reply({ statusCode: 204 });
  }).as('patchType');
}

function open(options: Scenario = {}) {
  mockAccount(options);
  setupRespondentOverview(editor, true, access);
  cy.wait('@accountHeader');
  cy.get(S.caseTypeGroup).should('be.visible');
}

function expectPatch(choice: string) {
  cy.wait('@patchType').then(({ request }) => {
    expect(request.body).to.deep.equal({ case_type: choice });
    expect(request.headers['business-unit-id']).to.eq('9');
    expect(request.headers['if-match']).to.eq('"7"');
  });
}

function expectReturn(choice: string) {
  cy.wait(['@accountHeader', '@accountSummary']);
  routeIs(detailsPath);
  cy.get(S.header).should('contain.text', choice);
  cy.get(S.caseTypeSaved).should('have.length', 1).and('contain.text', saved);
}

describe('PO-11770 Change case type', () => {
  it(
    'AC1, AC2, AC6. loads one fresh Header, changes by keyboard and refreshes the saved account',
    { tags: buildTags() },
    () => {
      mockAccount({ fromDetails: true });
      cy.intercept(
        { method: 'GET', pathname: /\/(countries|major-creditors|respondent-account-party)$/ },
        { statusCode: 500 },
      ).as('unexpectedRead');
      setupRespondentOverview(detailsPath, true, access);
      cy.wait(['@accountHeader', '@accountSummary']);
      goToAction();
      cy.wait('@accountHeader');
      routeIs(editor);
      cy.get('main h1').should('have.length', 1).and('be.focused').and('have.text', 'Change case type');
      cy.get(S.caseTypeGroup).find('legend').should('contain.text', 'Select a case type');
      cy.get(S.caseTypeGroup).find('input').should('have.length', 3);
      cy.get('main select').should('not.exist');
      cy.get('@accountHeader.all').should('have.length', 2);
      cy.get('@accountSummary.all').should('have.length', 1);
      cy.get('@accountAuthority.all').should('have.length', 0);
      cy.get('@unexpectedRead.all').should('have.length', 0);
      audit();
      cy.press(Cypress.Keyboard.Keys.TAB);
      cy.get(S.caseTypeRadio(0)).should('be.checked').and('be.focused');
      cy.press(Cypress.Keyboard.Keys.DOWN);
      cy.get(S.caseTypeRadio(1)).should('be.checked');
      cy.press(Cypress.Keyboard.Keys.TAB);
      cy.get(S.saveCaseType).should('be.focused');
      pressNativeEnter();
      expectPatch('REMO Out');
      expectReturn('REMO Out');
      checkUnload(false);
      cy.get(S.tab('authority')).click();
      cy.wait('@accountAuthority');
      cy.get(S.caseTypeSaved).should('not.exist');
      cy.get(S.tab('at-a-glance')).click();
      cy.get(S.caseTypeSaved).should('not.exist');
      cy.get('@patchType.all').should('have.length', 1);
    },
  );

  it(
    'AC2, AC4, AC6, AC7. corrects a migrated empty selection with the linked error at 320px',
    { tags: buildTags() },
    () => {
      cy.viewport(320, 720);
      open({ choice: null });
      cy.get('input:checked').should('not.exist');
      clickFormAction(S.saveCaseType);
      noWrite();
      cy.get('.govuk-error-summary').should('be.focused').and('contain.text', 'There is a problem');
      cy.get(S.caseTypeError).should('contain.text', 'Select case type');
      cy.document().should((doc) =>
        expect(doc.documentElement.scrollWidth).to.be.at.most(doc.documentElement.clientWidth),
      );
      audit();
      cy.contains('.govuk-error-summary a', 'Select case type').click();
      cy.get(S.caseTypeRadio(0)).should('be.focused');
      cy.get(S.caseTypeRadio(2)).click();
      cy.get(S.caseTypeError).should('not.exist');
      clickFormAction(S.saveCaseType);
      expectPatch('REMO Out (CMS)');
      expectReturn('REMO Out (CMS)');
    },
  );

  for (const revert of [false, true]) {
    it(
      'AC5. returns without writing or confirming after ' + (revert ? 'reverting' : 'an unchanged Save'),
      { tags: buildTags() },
      () => {
        open({ choice: 'REMO Out (CMS)' });
        cy.window().then((win) => cy.stub(win, 'confirm').as('warning'));
        cy.get(S.caseTypeRadio(2)).should('be.checked');
        if (revert) {
          cy.get(S.caseTypeRadio(0)).click();
          checkUnload(true);
          cy.get(S.caseTypeRadio(2)).click();
        }
        checkUnload(false);
        clickFormAction(S.saveCaseType);
        cy.wait(['@accountHeader', '@accountSummary']);
        routeIs(detailsPath);
        cy.get('@warning').should('not.have.been.called');
        cy.get(S.caseTypeSaved).should('not.exist');
        noWrite();
      },
    );
  }

  it('AC5. protects one radio edit and honours both discard choices', { tags: buildTags() }, () => {
    open({ choice: 'REMO Out' });
    cy.window().then((win) => {
      const confirm = cy.stub(win, 'confirm').as('warning');
      confirm.onFirstCall().returns(false);
      confirm.onSecondCall().returns(true);
    });
    cy.get(S.caseTypeRadio(0)).click();
    checkUnload(true);
    clickFormAction(S.cancelCaseType);
    cy.get('@warning').should('have.been.calledOnceWithExactly', UNSAVED_CHANGES_WARNING);
    cy.get(S.caseTypeRadio(0)).should('be.checked');
    clickFormAction(S.cancelCaseType);
    cy.wait(['@accountHeader', '@accountSummary']);
    routeIs(detailsPath);
    cy.get(S.caseTypeSaved).should('not.exist');
    noWrite();
  });

  it('AC1. keeps editing unavailable until the owning Header resolves', { tags: buildTags() }, () => {
    let release!: () => void;
    const admission = new Promise<void>((resolve) => {
      release = resolve;
    });
    mockAccount({ fromDetails: true, admission });
    setupRespondentOverview(detailsPath, true, access);
    cy.wait(['@accountHeader', '@accountSummary']);
    goToAction();
    cy.get('@accountHeader.all').should('have.length', 2);
    cy.get(S.caseTypeGroup).should('not.exist');
    cy.then(() => release());
    cy.wait('@accountHeader');
    cy.get(S.caseTypeRadio(0)).should('be.checked');
    noWrite();
  });

  it('AC1. retries a failed menu admission and reads a real selection', { tags: buildTags() }, () => {
    mockAccount({ fromDetails: true, setupFailure: true });
    setupRespondentOverview(detailsPath, true, access);
    cy.wait(['@accountHeader', '@accountSummary']);
    goToAction();
    cy.wait(['@accountHeader', '@accountHeader']);
    cy.contains('SYN-READ').should('be.visible');
    cy.get(S.caseTypeGroup).should('not.exist');
    cy.get(S.changeCaseType).click();
    cy.wait('@accountHeader');
    cy.contains(S.caseTypeGroup + ' label', 'REMO In').should('be.visible');
    cy.get(S.caseTypeRadio(0)).should('be.checked').and('have.value', 'REMO In');
    noWrite();
  });

  for (const view of [false, true]) {
    it(
      'AC3. denies direct entry without ' + (view ? 'maintenance' : 'view') + ' permission',
      { tags: buildTags() },
      () => {
        mockAccount();
        setupRespondentOverview(editor, true, { unit: 9, view, maintenance: view ? undefined : 'owning' });
        if (view) cy.wait('@accountHeader');
        routeIs('/error/permission-denied');
        cy.get('@accountHeader.all').should('have.length', view ? 1 : 0);
        cy.get(S.caseTypeGroup).should('not.exist');
        noWrite();
      },
    );
  }

  it(
    'AC3. checks maintenance in the actual unit and falls back to At a glance on a direct denial',
    { tags: buildTags() },
    () => {
      mockAccount();
      setupRespondentOverview(editor, true, { ...access, maintenance: 'elsewhere' });
      cy.wait('@accountHeader');
      routeIs(denied);
      cy.contains('main a', 'Go back').should('have.attr', 'href', detailsPath).click();
      cy.wait(['@accountHeader', '@accountSummary']);
      routeIs(detailsPath);
      cy.get(S.moreActions).click();
      cy.get(S.changeCaseType).should('have.attr', 'href', denied).click();
      routeIs(denied);
      cy.get('@accountHeader.all').should('have.length', 2);
      noWrite();
    },
  );

  for (const failure of [409, 503]) {
    it(
      'AC4, AC6. focuses a recoverable ' + failure + ' and retries only on a second submit',
      { tags: buildTags() },
      () => {
        open({ failure });
        cy.get(S.caseTypeRadio(1)).click();
        cy.press(Cypress.Keyboard.Keys.TAB);
        cy.get(S.saveCaseType).should('be.focused');
        pressNativeEnter();
        expectPatch('REMO Out');
        cy.get(S.caseTypeSaveError).should('be.focused').and('contain.text', 'SYN-WRITE');
        cy.get(S.caseTypeRadio(1)).should('be.checked');
        checkUnload(true);
        cy.get('@patchType.all').should('have.length', 1);
        cy.get(S.saveCaseType).click();
        expectPatch('REMO Out');
        expectReturn('REMO Out');
      },
    );
  }

  for (const [failure, page] of [
    [409, 'concurrency-failure'],
    [403, 'permission-denied'],
    [400, 'internal-server'],
    [500, 'internal-server'],
  ] as const) {
    it(
      'AC4. opens ' + page + ' after a terminal ' + failure + ' with no warning or replay',
      { tags: buildTags() },
      () => {
        open({ failure, terminal: true });
        cy.window().then((win) => cy.stub(win, 'confirm').as('warning'));
        cy.get(S.caseTypeRadio(1)).click();
        cy.get(S.saveCaseType).click();
        expectPatch('REMO Out');
        routeIs('/error/' + page);
        cy.get('@warning').should('not.have.been.called');
        cy.get('@patchType.all').should('have.length', 1);
        cy.get(S.caseTypeSaved).should('not.exist');
      },
    );
  }

  it('AC4. locks Save and waits for settlement before completing a requested departure', { tags: buildTags() }, () => {
    let release!: () => void;
    const hold = new Promise<void>((resolve) => {
      release = resolve;
    });
    open({ hold });
    cy.get(S.caseTypeRadio(2)).click();
    cy.get(S.saveCaseType).click();
    cy.get('main output').should('contain.text', 'Saving case type');
    cy.get(S.saveCaseType).should('be.disabled').closest('form').should('have.attr', 'inert');
    pressNativeEnter();
    cy.get<Router>('@respondentRouter').then((router) => {
      void router.navigateByUrl(detailsPath + '#authority');
    });
    routeIs(editor);
    cy.then(() => release());
    expectPatch('REMO Out (CMS)');
    cy.wait(['@accountHeader', '@accountAuthority']);
    routeIs(detailsPath + '#authority');
    cy.get(S.caseTypeSaved).should('not.exist');
    cy.get('@patchType.all').should('have.length', 1);
  });

  it('AC4, AC5. retries only the return when the fresh Header failed', { tags: buildTags() }, () => {
    open({ returnFailures: 2 });
    cy.get(S.caseTypeRadio(1)).click();
    cy.get(S.saveCaseType).click();
    expectPatch('REMO Out');
    cy.wait(['@accountHeader', '@accountHeader']);
    cy.contains(saved).should('be.visible');
    cy.get(S.respondentChangeReturn)
      .should('be.focused')
      .and('have.attr', 'href', detailsPath)
      .and('contain.text', 'Return to At a glance');
    pressNativeEnter();
    expectReturn('REMO Out');
    cy.get('@patchType.all').should('have.length', 1);
  });

  it('AC4. preserves the confirmed write alongside a failed summary', { tags: buildTags() }, () => {
    open({ summaryFailure: true });
    cy.get(S.caseTypeRadio(2)).click();
    cy.get(S.saveCaseType).click();
    expectPatch('REMO Out (CMS)');
    expectReturn('REMO Out (CMS)');
    cy.wait('@accountSummary');
    cy.get(S.error('summary')).should('contain.text', 'SYN-READ');
    cy.get('@patchType.all').should('have.length', 1);
  });

  it('AC5. should reach Refresh before Save Dismiss on a stale return', { tags: buildTags() }, () => {
    open({ stale: true });
    cy.get(S.caseTypeRadio(1)).click();
    cy.get(S.saveCaseType).click();
    expectPatch('REMO Out');
    expectReturn('REMO Out');
    cy.get(S.warning).should('be.visible');

    tabToFirstAccountControl();
    cy.press(Cypress.Keyboard.Keys.TAB);
    cy.get(S.caseTypeSaved).find('button').should('be.focused').and('have.text', 'Dismiss');
    pressNativeEnter();
    cy.get(S.caseTypeSaved).should('not.exist');
    cy.get(S.warning).should('be.visible');
    cy.get('@patchType.all').should('have.length', 1);
  });

  it(
    'AC5. separates the saved message from a mismatched summary and clears it on Refresh',
    { tags: buildTags() },
    () => {
      open({ stale: true });
      cy.get(S.caseTypeRadio(1)).click();
      cy.get(S.saveCaseType).click();
      expectPatch('REMO Out');
      expectReturn('REMO Out');
      cy.get(S.warning).should('be.visible');
      cy.get(S.refresh).click();
      cy.wait(['@accountHeader', '@accountSummary']);
      cy.get(S.caseTypeSaved).should('not.exist');
      cy.get(S.warning).should('not.exist');
      cy.get(S.confirmation).should('be.visible');
    },
  );
});
