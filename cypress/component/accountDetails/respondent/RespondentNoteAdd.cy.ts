import { Location } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import type { Router } from '@angular/router';
import { UNSAVED_CHANGES_WARNING } from '../../../shared/constants/create-casefile-test-copy.constant';
import { AccountNoteAddSelectors as S } from '../../../shared/selectors/account-note-add.selectors';
import { RespondentAccountDetailsSelectors as R } from '../../../shared/selectors/respondent-account-details.selectors';
import { pressDashboardEnter as enter } from '../../../support/utils/press-dashboard-enter';
import { NOTE_COPY as copy } from '../constants/account-note-add.constant';
import { interceptNotes } from '../intercept/account-note-add.intercept';
import { noteAccounts } from '../mocks/account-note-add.mock';
import { holdResponse, noteStore, seedNote, setupAccountNote } from '../setup/account-note-add.setup';

const buildTags = () => ['@JIRA-STORY:PO-11772', '@JIRA-EPIC:PO-6507', '@JIRA-LABEL:release-1c-rm-account-details'];
const role = 'respondent';
const { details, editor } = noteAccounts[role];
const routeIs = (path: string) => cy.get('@respondentRouter').its('url').should('eq', path);
const posts = (n: number) => cy.get('@postNote.all').should('have.length', n);
const audit = () => {
  cy.injectAxe({ axeCorePath: 'node_modules/axe-core/axe.min.js' });
  cy.checkA11y();
};
const reflow = () =>
  cy.document().then((doc) => expect(doc.documentElement.scrollWidth).to.be.at.most(doc.documentElement.clientWidth));
function open(options: Parameters<typeof interceptNotes>[1] = {}) {
  const state = interceptNotes(role, options);
  setupAccountNote(role);
  cy.wait('@noteHeader');
  cy.get(S.field).should('be.visible').and('have.value', '');
  return state;
}
function expectWrite(text: string, etag = '"7"') {
  cy.wait('@postNote').then(({ request }) => {
    expect(request.body).to.deep.equal({
      note: { record_type: 'respondent account', record_id: '11748', note_type: 'NT', note_text: text },
    });
    expect(request.headers['business-unit-id']).to.eq('44');
    expect(request.headers['if-match']).to.eq(etag);
  });
}
function reachNote(remaining = 12): void {
  cy.press(Cypress.Keyboard.Keys.TAB);
  cy.document().then((doc) => {
    if (doc.activeElement?.matches(R.addNote) || remaining === 1) {
      cy.get(R.addNote)
        .should('be.focused')
        .and((el) => expect(el[0].matches(':focus-visible')).to.equal(true));
      return;
    }
    reachNote(remaining - 1);
  });
}
function tab(selector: string) {
  cy.press(Cypress.Keyboard.Keys.TAB);
  cy.get(selector)
    .should('be.focused')
    .and('be.visible')
    .and((element) => expect(element[0].matches(':focus-visible')).to.equal(true));
}

describe('Respondent Add account note', () => {
  it(
    'AC1, AC2, AC4, AC5, AC6. should admit by keyboard, lock once and announce the refreshed account',
    { tags: buildTags() },
    () => {
      const entry = holdResponse(),
        write = holdResponse(),
        header = holdResponse(),
        summary = holdResponse();
      const state = interceptNotes(role, {
        holdEntry: entry.pending,
        holdWrite: write.pending,
        holdReturn: header.pending,
        holdSummary: summary.pending,
      });
      setupAccountNote(role, { fromDetails: true });
      cy.wait(['@noteHeader', '@noteSummary']);
      cy.get(R.moreActions).should('not.exist');
      cy.get(R.heading).should('be.visible');
      cy.get(R.addNote).should('have.attr', 'href', editor);
      reachNote();
      cy.press(Cypress.Keyboard.Keys.ENTER);
      cy.get('@noteHeader.all').should('have.length', 2);
      cy.get(S.form).should('not.exist');
      cy.get(R.heading).should('be.visible');
      cy.then(entry.release);
      cy.wait('@noteHeader');
      routeIs(editor);
      cy.get('main h1').should('have.length', 1).and('be.focused').and('have.text', 'Add account note');
      cy.title().should('eq', 'OPAL - Add account note');
      cy.contains('main .govuk-caption-l', 'RM0011748 – Ms Alex TEST');
      cy.get('#primaryNavigation').should('not.exist');
      cy.get('label[for=note]').should('have.class', 'govuk-visually-hidden').and('contain.text', 'Add account note');
      cy.get(S.hint).should('contain.text', 'You can view notes in account history');
      cy.get(S.field).should('have.attr', 'aria-describedby', 'note-hint note-with-hint-info');
      cy.get(S.count).should('have.attr', 'aria-live', 'polite');
      audit();
      tab(S.field);
      cy.focused().type('  First!');
      enter();
      cy.focused().type('Second  ');
      tab(S.save);
      enter();
      cy.contains('main output', 'Saving note').should('be.visible');
      cy.get(S.save).should('be.disabled').closest('form').should('have.attr', 'inert');
      enter();
      cy.get(S.save).then((el) => el[0].click());
      cy.get(S.form + ' form').trigger('submit', { force: true });
      posts(1);
      cy.then(write.release);
      expectWrite('  First!\nSecond  ');
      cy.get('@noteHeader.all').should('have.length', 3);
      cy.get(S.field).should('not.exist');
      cy.contains(copy.saved).should('be.visible');
      cy.then(header.release);
      cy.get('@noteSummary.all').should('have.length', 2);
      cy.then(summary.release);
      cy.wait(['@noteHeader', '@noteSummary']);
      routeIs(details);
      cy.get(S.saved(role)).should('have.length', 1).and('contain.text', copy.saved);
      cy.get(R.heading).should('be.focused');
      cy.get('main').should('not.contain.text', 'First!');
      cy.then(() => expect(state).to.deep.equal({ version: 8, accepted: 1 }));
      posts(1);
      audit();
      cy.get(R.addNote).click();
      cy.get(S.field).should('have.value', '');
    },
  );
  it(
    'AC4, AC6, AC7. should focus the linked empty error, correct it and enforce the native limit',
    { tags: buildTags() },
    () => {
      open({ longName: true });
      cy.viewport(320, 800);
      tab(S.field);
      tab(S.save);
      enter();
      cy.get(S.summary).should('be.focused').and('contain.text', 'There is a problem');
      cy.get(S.error).should('contain.text', copy.empty);
      cy.get(S.field).should('have.attr', 'aria-describedby', 'note-hint note-error-message note-with-hint-info');
      reflow();
      audit();
      tab(S.summary + ' a');
      cy.press(Cypress.Keyboard.Keys.ENTER);
      cy.get(S.field).should('be.focused').and('have.attr', 'maxlength', '1000');
      seedNote('x'.repeat(999));
      cy.get(S.count).should('contain.text', '1 character remaining');
      cy.get(S.field)
        .type('YZ')
        .should('have.value', 'x'.repeat(999) + 'Y');
      cy.get(S.count).should('contain.text', '0 characters remaining');
      cy.get(S.error).should('not.exist');
      cy.get(S.summary).should('not.exist');
      posts(0);
      reflow();
    },
  );
  it(
    'AC4, AC7. should reject an injected overflow until corrected and save whitespace exactly',
    { tags: buildTags() },
    () => {
      open();
      seedNote('x'.repeat(1001));
      cy.get(S.save).click();
      cy.get(S.error).should('contain.text', copy.limit);
      cy.get(S.summary).should('be.focused').and('contain.text', copy.limit);
      posts(0);
      tab(S.summary + ' a');
      cy.press(Cypress.Keyboard.Keys.ENTER);
      cy.get(S.field).should('be.focused').clear().type('   ');
      cy.get(S.save).click();
      expectWrite('   ');
      routeIs(details);
      posts(1);
    },
  );
  it(
    'AC4, AC6. should hold conflict recovery, update the caption and save only on a deliberate second activation',
    { tags: buildTags() },
    () => {
      const hold = holdResponse();
      const state = open({ failure: 409, holdRecovery: hold.pending });
      tab(S.field);
      cy.get(S.field).type('Draft').as('original', { type: 'static' });
      tab(S.save);
      enter();
      expectWrite('Draft');
      cy.contains('output', 'Refreshing account details');
      cy.get(S.save).should('be.disabled');
      cy.get(S.field).closest('form').should('have.attr', 'inert');
      posts(1);
      routeIs(editor);
      cy.then(hold.release);
      cy.wait('@noteHeader');
      cy.get(S.alert).should('be.focused').and('contain.text', copy.conflict).and('contain.text', 'NOTE-WRITE');
      cy.get(S.alert)
        .find('[role=alert]')
        .should('contain.text', 'error: Add account note. There was a problem. Error code: NOTE-WRITE');
      cy.contains('.govuk-caption-l', 'UPDATED');
      cy.get('@original').should('be.visible').and('have.value', 'Draft');
      cy.get('@exceptions').should('not.have.been.called');
      cy.get(S.warning).should('not.exist');
      audit();
      posts(1);
      cy.get(S.save).click();
      expectWrite('Draft', '"8"');
      routeIs(details);
      posts(2);
      cy.then(() => expect(state.accepted).to.equal(1));
    },
  );
  it(
    'AC4, AC6. should focus the stale warning and require a read-only keyboard Refresh before another write',
    { tags: buildTags() },
    () => {
      const hold = holdResponse();
      open({ failure: 409, recoveryFailures: 2, holdRecovery: hold.pending, longName: true });
      cy.viewport(320, 800);
      cy.get(S.field).type('Keep');
      cy.get(S.save).click();
      expectWrite('Keep');
      cy.wait(['@noteHeader', '@noteHeader']);
      cy.get(S.alert).should('be.focused').and('contain.text', 'NOTE-READ').and('not.contain.text', 'NOTE-WRITE');
      cy.get(S.warning).should('contain.text', copy.outdated);
      cy.contains('Retry').should('not.exist');
      reflow();
      audit();
      cy.get(S.field).type('!');
      cy.get(S.save).click();
      cy.get(S.warning).should('be.focused');
      tab(S.refresh);
      cy.press(Cypress.Keyboard.Keys.ENTER);
      cy.get(S.refresh).should('have.attr', 'aria-disabled', 'true');
      cy.press(Cypress.Keyboard.Keys.ENTER);
      cy.get(S.refresh).click();
      cy.get('@noteHeader.all').should('have.length', 4);
      posts(1);
      cy.then(hold.release);
      cy.wait('@noteHeader');
      cy.get(S.warning).should('not.exist');
      cy.get(S.alert).should('contain.text', copy.conflict).and('contain.text', 'NOTE-WRITE');
      cy.get(S.field).should('have.value', 'Keep!');
      posts(1);
      reflow();
      cy.get(S.save).click();
      expectWrite('Keep!', '"8"');
      routeIs(details);
      cy.get(S.saved(role)).should('contain.text', copy.saved);
      reflow();
    },
  );
  it(
    'AC1, AC6. should keep moved focus while admission fails and retry by re-entering the link',
    { tags: buildTags() },
    () => {
      const hold = holdResponse();
      interceptNotes(role, { holdEntry: hold.pending, admissionFailure: true });
      setupAccountNote(role, { fromDetails: true });
      cy.wait(['@noteHeader', '@noteSummary']);
      reachNote();
      cy.press(Cypress.Keyboard.Keys.ENTER);
      cy.get('@noteHeader.all').should('have.length', 2);
      tab(R.tab('at-a-glance'));
      cy.then(hold.release);
      cy.wait(['@noteHeader', '@noteHeader']);
      cy.contains('main [role=alert]', 'NOTE-READ').should('be.visible');
      cy.get(R.tab('at-a-glance')).should('be.focused');
      routeIs(details);
      cy.get(S.form).should('not.exist');
      audit();
      cy.get(R.addNote).click();
      cy.wait('@noteHeader');
      cy.get(S.field).should('be.visible');
      posts(0);
    },
  );
  it(
    'AC4, AC6. should keep a failed draft out of diagnostics and storage and retry only when asked',
    { tags: buildTags() },
    () => {
      const marker = 'NOTE-PRIVACY-CHECK';
      open({ failure: 503 });
      cy.window().then((win) => {
        for (const method of ['debug', 'log', 'warn', 'info', 'error'] as const) cy.spy(win.console, method).as(method);
      });
      cy.get(S.field).type(marker, { log: false });
      cy.get(S.save).click();
      cy.wait('@postNote');
      cy.get(S.alert).should('be.focused').and('contain.text', 'NOTE-WRITE');
      cy.get('main').then((el) => expect(el.text().includes(marker)).to.equal(false));
      cy.get(S.field).then((el) => expect(el.val() === marker).to.equal(true));
      posts(1);
      cy.window().then((win) => {
        const surfaces = [
          win.location.href,
          win.document.title,
          win.history.state,
          win.localStorage,
          win.sessionStorage,
        ];
        expect(JSON.stringify(surfaces).includes(marker)).to.equal(false);
      });
      routeIs(editor);
      cy.get(S.save).click();
      cy.wait('@postNote').its('request.headers.if-match').should('eq', '"7"');
      routeIs(details);
      posts(2);
      for (const alias of ['debug', 'log', 'warn', 'info', 'error', 'exceptions', 'pageViews']) {
        cy.get('@' + alias)
          .its('args')
          .then((args) => expect(JSON.stringify(args).includes(marker), alias).to.equal(false));
      }
    },
  );
  it('AC5. should protect spaces with both Cancel choices and a cancelable unload', { tags: buildTags() }, () => {
    open();
    cy.window().then((win) => {
      const warning = cy.stub(win, 'confirm').as('warning');
      warning.onFirstCall().returns(false);
      warning.onSecondCall().returns(true);
    });
    tab(S.field);
    cy.get(S.field).type('   ');
    noteStore().then((store) => expect(store.dirty()).to.equal(true));
    cy.window().then((win) =>
      expect(win.dispatchEvent(new win.Event('beforeunload', { cancelable: true }))).to.equal(false),
    );
    tab(S.save);
    tab(S.cancel);
    cy.press(Cypress.Keyboard.Keys.ENTER);
    cy.get('@warning').should('have.been.calledOnceWithExactly', UNSAVED_CHANGES_WARNING);
    cy.get(S.field).should('have.value', '   ');
    routeIs(editor);
    cy.get(S.cancel).click();
    cy.wait('@noteSummary');
    routeIs(details);
    cy.get('@warning').should('have.been.calledTwice');
    cy.get(S.saved(role)).should('not.exist');
    posts(0);
  });
  it('AC5. should retain edits on declined Back and follow the confirmed destination', { tags: buildTags() }, () => {
    interceptNotes(role);
    setupAccountNote(role, { fromDetails: true });
    cy.wait(['@noteHeader', '@noteSummary']);
    cy.get(R.addNote).click();
    cy.get(S.field).type('Keep');
    noteStore().then((store) => expect(store.dirty()).to.equal(true));
    cy.window().then((win) => {
      const warning = cy.stub(win, 'confirm').as('warning');
      warning.onFirstCall().returns(false);
      warning.onSecondCall().returns(true);
    });
    cy.get<Router>('@respondentRouter').then((router) => {
      router.setUpLocationChangeListener();
      TestBed.inject(Location).back();
    });
    cy.get('@warning').should('have.been.calledOnceWithExactly', UNSAVED_CHANGES_WARNING);
    routeIs(editor);
    cy.get(S.field).should('have.value', 'Keep');
    const next = editor + '/permission-denied';
    cy.get<Router>('@respondentRouter').then((router) => router.navigateByUrl(next));
    cy.get('@warning').should('have.been.calledTwice');
    routeIs(next);
    cy.contains('main h1', copy.denied).should('be.focused');
    posts(0);
  });
});
