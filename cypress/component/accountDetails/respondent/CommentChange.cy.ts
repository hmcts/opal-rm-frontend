import type { Router } from '@angular/router';
import {
  RESPONDENT_ACCOUNT_AT_A_GLANCE_MOCK as summary,
  RESPONDENT_ACCOUNT_HEADER_MOCK as header,
} from 'src/app/flows/cases/services/opal-maintenance-service/mocks/opal-maintenance-respondent-account.mock';
import { UNSAVED_CHANGES_WARNING } from '../../../shared/constants/create-casefile-test-copy.constant';
import { RespondentAccountDetailsSelectors as S } from '../../../shared/selectors/respondent-account-details.selectors';
import { clickFormAction } from '../../../support/utils/click-form-action';
import { pressDashboardEnter as enter } from '../../../support/utils/press-dashboard-enter';
import {
  accountPath,
  detailsPath,
  interceptAccountRead,
  setupRespondentOverview,
} from './setup/respondent-overview.setup';

const buildTags = () => ['@JIRA-STORY:PO-11771', '@JIRA-EPIC:PO-6507', '@JIRA-LABEL:release-1c-rm-account-details'];
const editor = accountPath + '/comment/change';
const denied = editor + '/permission-denied';
const access = { view: true, maintenance: 'owning', unit: 9 } as const;
const saved = 'Comment updated.';
const original = 'Existing terms';
const routeIs = (url: string) => cy.get('@respondentRouter').its('url').should('eq', url);
const waitPair = () => cy.wait(['@accountHeader', '@accountSummary']);
const writeCount = (count: number) => cy.get('@writeComment.all').should('have.length', count);
const audit = () => {
  cy.injectAxe({ axeCorePath: 'node_modules/axe-core/axe.min.js' });
  cy.checkA11y();
};

interface Scenario {
  comment?: string | null;
  failAdmission?: boolean;
  reassigned?: boolean;
  holdAdmission?: Promise<void>;
  holdSummary?: Promise<void>;
  holdSave?: Promise<void>;
  summaryFailure?: 'entry' | 'return';
  returnFailure?: boolean;
  staleReturn?: boolean;
  failure?: number;
  terminal?: boolean;
}

function mockComment(options: Scenario = {}) {
  let comment = options.comment === undefined ? original : options.comment;
  let version = 7;
  let headers = 0;
  let summaries = 0;
  let writes = 0;
  const unavailable = { statusCode: 503, body: { retriable: true, operation_id: 'COMMENT-READ' } };
  interceptAccountRead('header-summary', async (req) => {
    headers++;
    if (headers === 2) await options.holdAdmission;
    if (options.failAdmission && headers >= 2 && headers <= 3) return req.reply(unavailable);
    if (options.returnFailure && writes && headers <= 3) return req.reply(unavailable);
    const businessUnitId = options.reassigned && headers > 1 ? 10 : access.unit;
    // Different versions on entry prove that the editor submits the summary token.
    const stale = options.staleReturn && headers === 3;
    const tag = version === 7 || stale ? String(version - 1) : String(version);
    req.reply({ body: { ...header, businessUnitId, version: tag }, headers: { ETag: '"' + tag + '"' } });
  });
  interceptAccountRead('at-a-glance', async (req) => {
    summaries++;
    if (summaries === 2) await options.holdSummary;
    if ((options.summaryFailure === 'entry' && summaries <= 2) || (options.summaryFailure === 'return' && writes))
      return req.reply(unavailable);
    req.reply({ body: { ...summary, comment, version: String(version) }, headers: { ETag: '"' + version + '"' } });
  });
  cy.intercept('PATCH', '/opal-maintenance-service/respondent-accounts/' + header.respondentAccountId, async (req) => {
    writes++;
    await options.holdSave;
    if (writes === 1 && options.failure) {
      return req.reply({
        statusCode: options.failure,
        body: { retriable: !options.terminal, operation_id: 'COMMENT-WRITE' },
      });
    }
    comment = req.body.account_comment;
    version++;
    req.reply({
      statusCode: 200,
      body: {
        respondent_account_id: String(header.respondentAccountId),
        version_number: version,
        account_comment: comment,
      },
      headers: { ETag: '"' + version + '"' },
    });
  }).as('writeComment');
}

function open(options: Scenario = {}) {
  mockComment(options);
  setupRespondentOverview(editor, true, access);
  waitPair();
  cy.get(S.comment).should('be.visible');
}

function expectPatch(text: string) {
  cy.wait('@writeComment').then(({ request }) => {
    expect(request.body).to.deep.equal({ account_comment: text });
    expect(request.headers['business-unit-id']).to.eq('9');
    expect(request.headers['if-match']).to.eq('"7"');
  });
}

function expectReturn(text: string) {
  waitPair();
  routeIs(detailsPath);
  cy.get(S.commentSaved).should('have.length', 1).and('contain.text', saved);
  if (text) {
    cy.get(S.commentText).should(($p) =>
      expect($p.text().trim().replace(/\s+/g, ' ')).to.equal(text.replace(/\s+/g, ' ')),
    );
    cy.get(S.changeComment).should('contain.text', 'Change');
  } else {
    cy.get(S.commentText).find('[aria-hidden="true"]').should('have.text', '—');
    cy.get(S.commentText).find('.govuk-visually-hidden').should('have.text', 'No data');
    cy.get(S.changeComment).should('contain.text', 'Add comment').and('not.contain.text', 'Change');
  }
}

function tabToComment(left = 18): void {
  cy.press(Cypress.Keyboard.Keys.TAB);
  cy.document().then((doc) => {
    if (!doc.activeElement?.matches(S.changeComment) && left > 1) tabToComment(left - 1);
    else cy.get(S.changeComment).should('be.focused');
  });
}

describe('PO-11771 Add or edit case comment', () => {
  for (const move of [false, true]) {
    it(
      'AC1, AC4, AC6. should keep focus on ' + (move ? 'the next link' : 'Change') + ' after failed admission',
      { tags: buildTags() },
      () => {
        let release!: () => void;
        const holdAdmission = new Promise<void>((resolve) => {
          release = resolve;
        });
        mockComment({ failAdmission: true, holdAdmission });
        setupRespondentOverview(detailsPath, true, access);
        waitPair();
        tabToComment();
        enter();
        cy.get('@accountHeader.all').should('have.length', 2);
        if (move) {
          cy.press(Cypress.Keyboard.Keys.TAB);
          cy.get(S.changeComment).should('not.be.focused');
        }
        cy.focused().as('intendedFocus', { type: 'static' });
        cy.then(() => release());
        cy.wait(['@accountHeader', '@accountHeader']);
        cy.contains('COMMENT-READ').should('be.visible');
        cy.get('@intendedFocus').should('be.focused');
        if (!move) cy.get(S.changeComment).should('be.focused');
        cy.get(S.comment).should('not.exist');
        cy.get(S.changeComment).click();
        waitPair();
        cy.get(S.comment).should('have.value', original);
        writeCount(0);
      },
    );
  }
  it(
    'AC1, AC2, AC5, AC6. should open from Add, load the summary, save by keyboard and reopen exact lines',
    { tags: buildTags() },
    () => {
      let admit!: () => void;
      let load!: () => void;
      const holdAdmission = new Promise<void>((resolve) => {
        admit = resolve;
      });
      const holdSummary = new Promise<void>((resolve) => {
        load = resolve;
      });
      mockComment({ comment: null, holdAdmission, holdSummary, staleReturn: true });
      setupRespondentOverview(detailsPath, true, access);
      waitPair();
      cy.get(S.changeComment).should('contain.text', 'Add comment').click();
      cy.get('@accountHeader.all').should('have.length', 2);
      cy.get('@accountSummary.all').should('have.length', 1);
      cy.get(S.comment).should('not.exist');
      cy.then(() => admit());
      cy.wait('@accountHeader');
      cy.contains('main output', 'Loading comment').should('be.visible');
      cy.then(() => load());
      cy.wait('@accountSummary');
      cy.get('main h1').should('have.length', 1).and('have.text', 'Comment').and('be.focused');
      cy.contains('main .govuk-caption-l', header.accountNumber + ' – Ms Alex TEST').should('be.visible');
      cy.contains('label[for=comment]', 'Add or edit comment').should('be.visible');
      cy.get(S.comment).should('have.attr', 'aria-describedby', 'comment-hint comment-with-hint-info');
      cy.get(S.comment).should('have.attr', 'maxlength', '1000');
      cy.get('@accountHeader.all').should('have.length', 2);
      audit();
      cy.press(Cypress.Keyboard.Keys.TAB);
      cy.get(S.comment).should('be.focused').type('  First line');
      enter();
      cy.focused().type('Second line  ');
      cy.press(Cypress.Keyboard.Keys.TAB);
      cy.get(S.saveComment).should('be.focused');
      enter();
      const expected = 'First line\nSecond line';
      expectPatch(expected);
      expectReturn(expected);
      cy.get(S.warning).should('be.visible');
      cy.get(S.refresh).click();
      waitPair();
      cy.get(S.commentSaved).should('not.exist');
      cy.get(S.changeComment).click();
      waitPair();
      cy.get(S.comment).should('have.value', expected);
      writeCount(1);
    },
  );

  it(
    'AC2, AC5. should remove an existing comment with spaces, restore Add and reopen empty',
    { tags: buildTags() },
    () => {
      open({ comment: '  Existing terms  ' });
      cy.get(S.comment).should('have.value', original).clear().type('   ');
      clickFormAction(S.saveComment);
      expectPatch('');
      expectReturn('');
      cy.get(S.commentText).should('not.contain.text', original);
      cy.get(S.changeComment).click();
      waitPair();
      cy.get(S.comment).should('have.value', '');
      writeCount(1);
    },
  );

  it(
    'AC2, AC6. should reflow a full word at 320px in the editor and the returned comment',
    { tags: buildTags() },
    () => {
      cy.viewport(320, 800);
      const word = 'A'.repeat(1000);
      open({ comment: word.slice(0, -1) });
      const reflow = () =>
        cy.document().should(({ documentElement: page }) => expect(page.scrollWidth).to.be.at.most(page.clientWidth));
      cy.get(S.comment).type('{moveToEnd}A').should('have.value', word);
      cy.get('.govuk-character-count__status').should('contain.text', '0 characters remaining');
      reflow();
      clickFormAction(S.saveComment);
      expectPatch(word);
      expectReturn(word);
      reflow();
    },
  );

  it('AC2, AC7. should stop native input at the limit', { tags: buildTags() }, () => {
    const value = 'A'.repeat(999);
    open({ comment: value });
    cy.get(S.comment)
      .type('BC')
      .should('have.value', value + 'B');
    cy.get('.govuk-character-count__sr-status')
      .should('have.attr', 'aria-live', 'polite')
      .and('contain.text', '0 characters remaining');
    writeCount(0);
  });

  it(
    'AC4, AC6, AC7. should reject unchanged over-limit data before comparison and link the error to the field',
    { tags: buildTags() },
    () => {
      const error = 'Comment must be 1,000 characters or fewer';
      open({ comment: 'B'.repeat(1001) });
      cy.get(S.saveComment).click();
      cy.get('.govuk-error-summary').should('be.focused').and('contain.text', 'There is a problem');
      cy.get(S.commentError).should('contain.text', error);
      cy.get(S.comment).should('have.attr', 'aria-describedby').and('include', 'comment-error-message');
      writeCount(0);
      audit();
      cy.contains('.govuk-error-summary a', error).click();
      cy.get(S.comment).should('be.focused').type('{moveToEnd}{backspace}');
      cy.get('.govuk-error-message').should('not.exist');
      clickFormAction(S.saveComment);
      const corrected = 'B'.repeat(1000);
      expectPatch(corrected);
      expectReturn(corrected);
    },
  );

  for (const comment of [null, original]) {
    const action = comment ? 'Change' : 'Add';
    it('AC3. should hide ' + action + ' with no maintenance and block direct entry', { tags: buildTags() }, () => {
      mockComment({ comment });
      setupRespondentOverview(detailsPath, true, { view: true, unit: 9 });
      waitPair();
      cy.get(S.commentText).should('contain.text', comment ?? '—');
      cy.get(S.changeComment).should('not.exist');
      cy.get<Router>('@respondentRouter').then((router) => router.navigateByUrl(editor));
      cy.wait('@accountHeader');
      routeIs('/error/permission-denied');
      cy.get('@accountSummary.all').should('have.length', 1);
      writeCount(0);
    });
    it(
      'AC3. should leave ' + action + ' visible with maintenance but block both entries without view',
      { tags: buildTags() },
      () => {
        mockComment({ comment });
        setupRespondentOverview(detailsPath, true, { ...access, view: false });
        waitPair();
        cy.get(S.changeComment).should('contain.text', action).click();
        routeIs('/error/permission-denied');
        cy.get<Router>('@respondentRouter').then((router) => router.navigateByUrl(editor));
        routeIs('/error/permission-denied');
        cy.get('@accountHeader.all').should('have.length', 1);
        cy.get('@accountSummary.all').should('have.length', 1);
        writeCount(0);
      },
    );
    it('AC3. should route ' + action + ' to Go back with maintenance elsewhere', { tags: buildTags() }, () => {
      mockComment({ comment });
      setupRespondentOverview(editor, true, { ...access, maintenance: 'elsewhere' });
      cy.wait('@accountHeader');
      routeIs(denied);
      cy.get('@accountSummary.all').should('have.length', 0);
      cy.contains('main a', 'Go back').should('have.attr', 'href', detailsPath).click();
      waitPair();
      cy.get(S.changeComment).should('have.attr', 'href', denied).click();
      routeIs(denied);
      cy.get('@accountHeader.all').should('have.length', 2);
      cy.get(S.comment).should('not.exist');
      writeCount(0);
    });
  }

  it(
    'AC3. should check ownership again when selected and return to At a glance on late denial',
    { tags: buildTags() },
    () => {
      mockComment({ reassigned: true });
      setupRespondentOverview(detailsPath, true, access);
      waitPair();
      cy.get(S.changeComment).should('have.attr', 'href', editor).click();
      cy.wait('@accountHeader');
      routeIs(denied);
      cy.get('@accountSummary.all').should('have.length', 1);
      audit();
      cy.contains('main a', 'Go back').click();
      waitPair();
      routeIs(detailsPath);
      writeCount(0);
    },
  );

  it(
    'AC1, AC4. should retry on re-entry without turning an unavailable summary into an empty draft',
    { tags: buildTags() },
    () => {
      mockComment({ summaryFailure: 'entry' });
      setupRespondentOverview(editor, true, access);
      waitPair();
      cy.wait('@accountSummary');
      cy.contains('COMMENT-READ').should('be.visible');
      cy.get(S.comment).should('not.exist');
      audit();
      cy.contains('main a', 'Cancel').click();
      waitPair();
      cy.get(S.changeComment).click();
      waitPair();
      cy.get(S.comment).should('have.value', original);
      writeCount(0);
    },
  );

  for (const failure of [409, 503]) {
    it('AC4, AC6. should retain the draft and version for manual retry after ' + failure, { tags: buildTags() }, () => {
      open({ failure });
      cy.get(S.comment).clear().type('Draft  ');
      cy.press(Cypress.Keyboard.Keys.TAB);
      cy.get(S.saveComment).should('be.focused');
      enter();
      expectPatch('Draft');
      cy.get(S.commentSaveError).should('be.focused').and('contain.text', 'COMMENT-WRITE');
      cy.get(S.comment).should('have.value', 'Draft  ');
      writeCount(1);
      cy.get(S.saveComment).click();
      expectPatch('Draft');
      expectReturn('Draft');
      writeCount(2);
    });
  }

  for (const [failure, destination] of [
    [409, 'concurrency-failure'],
    [403, 'permission-denied'],
    [500, 'internal-server'],
  ] as const) {
    it(
      'AC4. should follow the terminal ' + failure + ' redirect without replay or an extra warning',
      { tags: buildTags() },
      () => {
        open({ failure, terminal: true });
        cy.window().then((win) => cy.stub(win, 'confirm').as('warning'));
        cy.get(S.comment).clear();
        cy.get(S.saveComment).click();
        expectPatch('');
        routeIs('/error/' + destination);
        cy.get('@warning').should('not.have.been.called');
        writeCount(1);
        cy.get(S.commentSaved).should('not.exist');
      },
    );
  }

  it('AC4. should wait for a locked save before continuing a departure', { tags: buildTags() }, () => {
    let finish!: () => void;
    open({
      holdSave: new Promise<void>((resolve) => {
        finish = resolve;
      }),
    });
    cy.get(S.comment).clear();
    cy.get(S.saveComment).click();
    cy.contains('main output', 'Saving comment').should('be.visible');
    cy.get(S.saveComment).should('be.disabled').closest('form').should('have.attr', 'inert');
    enter();
    cy.get<Router>('@respondentRouter').then((router) => {
      void router.navigateByUrl(detailsPath);
    });
    routeIs(editor);
    cy.then(() => finish());
    expectPatch('');
    expectReturn('');
    writeCount(1);
  });

  it('AC4, AC5. should focus Return on failure and repeat only the reads', { tags: buildTags() }, () => {
    open({ returnFailure: true });
    cy.get(S.comment).clear().type('Updated');
    cy.get(S.saveComment).click();
    expectPatch('Updated');
    cy.wait(['@accountHeader', '@accountHeader']);
    cy.contains(saved).should('be.visible');
    cy.get(S.respondentChangeReturn)
      .should('be.focused')
      .and('have.attr', 'href', detailsPath)
      .and('contain.text', 'Return to At a glance');
    enter();
    expectReturn('Updated');
    writeCount(1);
  });

  it('AC4. should distinguish failure to refresh the summary from failure to save', { tags: buildTags() }, () => {
    open({ summaryFailure: 'return' });
    cy.get(S.comment).clear();
    cy.get(S.saveComment).click();
    expectPatch('');
    waitPair();
    cy.wait('@accountSummary');
    routeIs(detailsPath);
    cy.get(S.error('summary')).should('contain.text', 'COMMENT-READ');
    cy.get(S.commentSaved).should('contain.text', saved);
    writeCount(1);
  });

  for (const baseline of [null, original]) {
    it('AC5. should skip writes for a reverted ' + (baseline ? 'edit' : 'addition'), { tags: buildTags() }, () => {
      open({ comment: baseline });
      cy.window().then((win) => cy.stub(win, 'confirm').as('warning'));
      cy.get(S.comment).type('x{backspace}   ');
      cy.get(S.saveComment).click();
      waitPair();
      routeIs(detailsPath);
      cy.get(S.commentSaved).should('not.exist');
      cy.get('@warning').should('not.have.been.called');
      writeCount(0);
    });
  }

  it(
    'AC5. should protect a dirty comment, keep declined edits and discard only after confirmation',
    { tags: buildTags() },
    () => {
      open();
      cy.window().then((win) => {
        const warning = cy.stub(win, 'confirm').as('warning');
        warning.onFirstCall().returns(false);
        warning.onSecondCall().returns(true);
      });
      cy.get(S.comment).clear().type('Keep until confirmed');
      cy.window().then((win) =>
        expect(win.dispatchEvent(new win.Event('beforeunload', { cancelable: true }))).to.equal(false),
      );
      clickFormAction(S.cancelComment);
      cy.get('@warning').should('have.been.calledOnceWithExactly', UNSAVED_CHANGES_WARNING);
      cy.get(S.comment).should('have.value', 'Keep until confirmed');
      clickFormAction(S.cancelComment);
      waitPair();
      routeIs(detailsPath);
      cy.get(S.commentText).should('contain.text', original);
      writeCount(0);
    },
  );
});
