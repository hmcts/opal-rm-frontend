import { AccountNoteAddSelectors as S } from '../../../shared/selectors/account-note-add.selectors';
import { ApplicantAccountDetailsSelectors as A } from '../../../shared/selectors/applicant-account-details.selectors';
import { NOTE_COPY as copy } from '../constants/account-note-add.constant';
import { interceptNotes } from '../intercept/account-note-add.intercept';
import { noteAccounts } from '../mocks/account-note-add.mock';
import { noteStore, setupAccountNote } from '../setup/account-note-add.setup';

const buildTags = () => ['@JIRA-STORY:PO-11772', '@JIRA-EPIC:PO-6507', '@JIRA-LABEL:release-1c-rm-account-details'];
const role = 'applicant';
const { details, editor } = noteAccounts[role];
const route = () => cy.get('@applicantRouter').its('url');
describe('Applicant Add account note', () => {
  it(
    'AC1, AC2, AC3. should save on the receiving Applicant even without creditor or maintenance status',
    { tags: buildTags() },
    () => {
      const state = interceptNotes(role);
      setupAccountNote(role, { fromDetails: true });
      cy.wait(['@noteHeader', '@noteSummary']);
      cy.get(A.addNote).should('have.attr', 'href', editor).click();
      cy.get('main h1').should('be.focused');
      cy.get('#primaryNavigation').should('not.exist');
      cy.get(S.field).type(' A{enter}B ');
      cy.get(S.save).click();
      cy.wait('@postNote').then(({ request, response }) => {
        expect(request.body).to.deep.equal({
          note: { record_type: 'applicant account', record_id: '11749', note_type: 'NT', note_text: ' A\nB ' },
        });
        expect(request.headers['business-unit-id']).to.eq('44');
        expect(request.headers['if-match']).to.eq('"7"');
        expect(response?.statusCode).to.eq(201);
      });
      cy.wait('@noteSummary');
      route().should('eq', details);
      cy.get(S.saved(role)).find('[role=status]').should('contain.text', copy.saved);
      cy.get('@noteHeader.all').should('have.length', 3);
      cy.then(() => expect(state.accepted).to.equal(1));
      cy.get(A.addNote).click();
      cy.get(S.field).should('have.value', '');
    },
  );
  it('AC3, AC6. should deny another unit before reading and go back by keyboard', { tags: buildTags() }, () => {
    interceptNotes(role);
    setupAccountNote(role, { fromDetails: true, owner: 45, maintenance: 44 });
    cy.wait(['@noteHeader', '@noteSummary']);
    cy.get(A.addNote)
      .should('have.attr', 'href', editor + '/permission-denied')
      .click();
    cy.contains('h1', copy.denied).should('be.focused');
    cy.get('#primaryNavigation').should('not.exist');
    cy.get('@noteHeader.all').should('have.length', 1);
    cy.get(S.field).should('not.exist');
    cy.injectAxe({ axeCorePath: 'node_modules/axe-core/axe.min.js' });
    cy.checkA11y();
    cy.press(Cypress.Keyboard.Keys.TAB);
    cy.contains('a', 'Go back').should('be.focused').and('have.attr', 'href', details);
    cy.press(Cypress.Keyboard.Keys.ENTER);
    cy.wait('@noteSummary');
    route().should('eq', details);
    cy.get('@postNote.all').should('have.length', 0);
  });
  it('AC5. should cancel cleanly after deleting the draft to empty', { tags: buildTags() }, () => {
    interceptNotes(role);
    setupAccountNote(role);
    cy.window().then((win) => cy.stub(win, 'confirm').as('warning'));
    cy.get(S.field).type('x');
    noteStore().then((store) => expect(store.dirty()).to.equal(true));
    cy.get(S.field).clear();
    noteStore().then((store) => expect(store.dirty()).to.equal(false));
    cy.get(S.cancel).click();
    cy.wait('@noteSummary');
    route().should('eq', details);
    cy.get('@warning').should('not.have.been.called');
    cy.get('@postNote.all').should('have.length', 0);
  });
});
