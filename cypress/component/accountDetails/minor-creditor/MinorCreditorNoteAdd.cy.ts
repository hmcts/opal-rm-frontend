import { AccountNoteAddSelectors as S } from '../../../shared/selectors/account-note-add.selectors';
import { MinorCreditorAccountDetailsSelectors as M } from '../../../shared/selectors/minor-creditor-account-details.selectors';
import { NOTE_COPY as copy } from '../constants/account-note-add.constant';
import { interceptNotes } from '../intercept/account-note-add.intercept';
import { noteAccounts } from '../mocks/account-note-add.mock';
import { setupAccountNote } from '../setup/account-note-add.setup';

const buildTags = () => ['@JIRA-STORY:PO-11772', '@JIRA-EPIC:PO-6507', '@JIRA-LABEL:release-1c-rm-account-details'];
const role = 'minor-creditor';
const { details, editor } = noteAccounts[role];
const route = () => cy.get('@minorCreditorRouter').its('url');
describe('Minor Creditor Add account note', () => {
  it(
    'AC1, AC2, AC5. should write once without a party link and retry only the failed return',
    { tags: buildTags() },
    () => {
      const state = interceptNotes(role, { returnFailure: true });
      setupAccountNote(role);
      cy.wait('@noteHeader');
      cy.get('#primaryNavigation').should('not.exist');
      cy.get(S.field).type('!');
      cy.get(S.save).click();
      cy.wait('@postNote').then(({ request, response }) => {
        expect(request.body).to.deep.equal({
          note: { record_type: 'minor creditor account', record_id: '11751', note_type: 'NT', note_text: '!' },
        });
        expect(request.headers['business-unit-id']).to.eq('44');
        expect(request.headers['if-match']).to.eq('"7"');
        expect(response?.statusCode).to.eq(201);
      });
      cy.wait(['@noteHeader', '@noteHeader']);
      route().should('eq', editor);
      cy.contains(copy.saved);
      cy.contains('main', 'NOTE-READ');
      cy.get(S.field).should('not.exist');
      cy.get(S.back).should('be.focused').and('have.attr', 'href', details);
      cy.press(Cypress.Keyboard.Keys.ENTER);
      cy.wait(['@noteHeader', '@noteSummary']);
      route().should('eq', details);
      cy.get(S.saved(role)).find('[role=status]').should('contain.text', copy.saved);
      cy.get(M.accountHeading).should('be.focused');
      cy.get('@postNote.all').should('have.length', 1);
      cy.then(() => expect(state.accepted).to.equal(1));
    },
  );
  it('AC3. should hide Add account note even with owning maintenance alone', { tags: buildTags() }, () => {
    interceptNotes(role);
    setupAccountNote(role, { fromDetails: true, owner: null, maintenance: 44 });
    cy.wait(['@noteHeader', '@noteSummary']);
    cy.get(M.accountHeading).should('be.visible');
    cy.get(M.addNote).should('not.exist');
    cy.get('@postNote.all').should('have.length', 0);
  });
  it('AC3, AC6. should recheck an owning link on entry and focus a late denial', { tags: buildTags() }, () => {
    interceptNotes(role, { lateDenial: true });
    setupAccountNote(role, { fromDetails: true });
    cy.wait(['@noteHeader', '@noteSummary']);
    cy.get(M.addNote).should('have.attr', 'href', editor).click();
    cy.wait('@noteHeader');
    route().should('eq', editor + '/permission-denied');
    cy.contains('main h1', copy.denied).should('be.focused');
    cy.get(S.form).should('not.exist');
    cy.get('@postNote.all').should('have.length', 0);
  });
});
