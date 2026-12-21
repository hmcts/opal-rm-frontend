import { APPLICANT_ACCOUNT_DETAILS_MOCK as fullDetails } from 'src/app/flows/cases/services/opal-maintenance-service/mocks/opal-maintenance-applicant-details.mock';
import { pressDashboardEnter } from '../../../support/utils/press-dashboard-enter';
import { approvedPath, detailsPath, publishedApplicant, setupApplicantOverview } from './applicant-overview.setup';
import {
  APPLICANT_ACCOUNT_AT_A_GLANCE_MOCK as summary,
  APPLICANT_ACCOUNT_HEADER_MOCK as header,
} from 'src/app/flows/cases/services/opal-maintenance-service/mocks/opal-maintenance-applicant-account.mock';

const buildTags = () => ['@JIRA-STORY:PO-11749', '@JIRA-EPIC:PO-6507', '@JIRA-LABEL:release-1c-rm-account-details'];
const root = '/opal-maintenance-service/applicant-accounts/11749';
const route = () => cy.get('@applicantRouter').its('url');
const ok = (body: object, etag = '"v1"') => ({
  statusCode: 200,
  body,
  headers: { ETag: etag },
});

function interceptReads(headerBody = header, summaryBody = summary) {
  cy.intercept({ method: 'GET', pathname: root + '/header-summary' }, ok(headerBody)).as('header');
  cy.intercept({ method: 'GET', pathname: root + '/at-a-glance' }, ok(summaryBody)).as('summary');
}

function interceptApproved() {
  cy.intercept(
    { pathname: '/opal-maintenance-service/draft-casefiles', query: { casefile_status: 'PUBLISHED' } },
    { count: 1, summaries: [publishedApplicant] },
  );
  cy.intercept(
    { pathname: '/opal-maintenance-service/draft-casefiles', query: { casefile_status: 'REJECTED' } },
    { count: 0 },
  );
}

function assertOverviewLayout() {
  cy.contains('.govuk-tag--grey', /^Applicant$/).should('be.visible');
  cy.get('#applicant-account-heading').should('have.css', 'margin-bottom', '20px');
  for (const headingId of ['applicant-card-heading', 'applicant-linked-respondent-heading']) {
    cy.get(`section[aria-labelledby="${headingId}"]`).should(($section) => {
      const section = $section[0];
      const row = section.parentElement!;
      const width = section.getBoundingClientRect().width;
      expect(width / row.getBoundingClientRect().width, 'desktop column width').to.be.closeTo(1 / 3, 0.01);

      const divider = section.querySelector('hr[aria-hidden="true"]')!;
      expect(divider.classList.contains('govuk-blue-background-colour'), 'decorative blue divider').to.equal(true);

      const label = section.querySelector('dt')!.getBoundingClientRect();
      const value = section.querySelector('dd')!.getBoundingClientRect();
      expect(value.top, 'value below its label').to.be.at.least(label.bottom);
      expect(value.left, 'value aligned with its label').to.be.closeTo(label.left, 1);
    });
  }
}

describe('Applicant account overview', () => {
  beforeEach(() => {
    cy.intercept({ method: 'GET', pathname: root }, ok(fullDetails));
  });
  it(
    'AC1, AC2, AC4, AC6. opens the published Applicant and links to the Respondent returned by the API',
    { tags: buildTags() },
    () => {
      cy.viewport(1024, 900);
      interceptApproved();
      const linkedRespondentId = 11999;
      cy.intercept(
        { method: 'GET', pathname: root + '/header-summary' },
        ok({
          ...header,
          applicantAccountId: String(header.applicantAccountId),
          respondentAccountId: String(linkedRespondentId),
        }),
      ).as('header');
      let releaseSummary!: () => void;
      const pendingSummary = new Cypress.Promise<void>((resolve) => {
        releaseSummary = resolve;
      });
      cy.intercept({ method: 'GET', pathname: root + '/at-a-glance' }, (request) =>
        pendingSummary.then(() => request.reply(ok({ ...summary, respondentAccountId: String(linkedRespondentId) }))),
      ).as('summary');
      cy.intercept('/opal-maintenance-service/respondent-accounts/**', cy.spy().as('respondentReads'));
      setupApplicantOverview(approvedPath);
      cy.contains('a', header.accountNumber).click();
      cy.wait('@header').its('request.query').should('deep.equal', {});
      cy.contains('p', 'Loading account details').should('be.visible');
      cy.get('#applicant-account-loading').should('contain.text', 'Loading account details');
      cy.get('#applicant-account-tabs').should('not.exist');
      cy.get('#primaryNavigation').should('be.visible');
      cy.then(() => releaseSummary());
      cy.wait('@summary').its('request.query').should('deep.equal', {});
      route().should('eq', detailsPath);
      cy.get('h1').should('contain.text', 'Ms Synthetic EXAMPLE');
      cy.get('#primaryNavigation').should('be.visible');
      cy.contains('29 February 2000').should('contain.text', 'Age 24');
      cy.get('#applicant-account-restriction').should('contain.text', 'RESTRICTED');
      cy.get('#applicant-account-respondent-restriction').should('not.exist');
      cy.contains('1 Example Road');
      cy.contains('United Kingdom');
      cy.get('#applicant-account-payout').should('contain.text', '£0.00');
      cy.contains('a', summary.respondent.accountNumber).should(
        'have.attr',
        'href',
        `/cases/account/respondent/${linkedRespondentId}/details`,
      );
      cy.get('@respondentReads').should('not.have.been.called');
      assertOverviewLayout();
      cy.injectAxe({ axeCorePath: 'node_modules/axe-core/axe.min.js' });
      cy.checkA11y();
      cy.screenshot('applicant-overview-desktop');
      cy.viewport(320, 800);
      cy.document().its('documentElement.scrollWidth').should('be.lte', 320);
      cy.screenshot('applicant-overview-reflow');
    },
  );

  it('shows a restricted linked Respondent independently of the Applicant', { tags: buildTags() }, () => {
    interceptReads(header, {
      ...summary,
      applicant: { ...summary.applicant, restricted: false },
      respondent: { ...summary.respondent, restricted: true },
    });
    setupApplicantOverview();
    cy.get('section[aria-labelledby="applicant-linked-respondent-heading"]')
      .find('#applicant-account-respondent-restriction')
      .should('be.visible')
      .and('contain.text', 'RESTRICTED');
    cy.get('#applicant-account-restriction').should('not.exist');
  });

  it('AC1, AC3. shows an Applicant account number as text for a draft-only user', { tags: buildTags() }, () => {
    interceptApproved();
    setupApplicantOverview(approvedPath, true, null, false);
    cy.get('[data-column="applicantAccount"]')
      .should('contain.text', header.accountNumber)
      .find('a')
      .should('not.exist');
    cy.get('[data-column="respondentAccount"] a').should('contain.text', summary.respondent.accountNumber);
  });

  it('AC2, AC4. shows an organisation with missing optional data and no payout', { tags: buildTags() }, () => {
    const organisationName = { organisationName: 'Synthetic organisation' };
    interceptReads(
      { ...header, kind: 'organisation', name: organisationName, isCreditor: false, awaitingPayout: undefined },
      { ...summary, applicant: { kind: 'organisation', name: organisationName } },
    );
    setupApplicantOverview();
    cy.contains('h1', 'Synthetic organisation');
    cy.contains('No data');
    cy.contains('Date of birth').should('not.exist');
    cy.contains('RESTRICTED').should('not.exist');
    cy.contains('Awaiting payout').should('not.exist');
  });

  it('AC2, AC4, AC5. keeps the overview layout for an individual non-creditor', { tags: buildTags() }, () => {
    cy.viewport(1024, 900);
    interceptReads({ ...header, isCreditor: false, awaitingPayout: undefined });
    setupApplicantOverview();
    cy.contains('h1', 'Ms Synthetic EXAMPLE');
    cy.contains('Awaiting payout').should('not.exist');
    cy.contains('Respondent account').should('be.visible');
    assertOverviewLayout();
    cy.injectAxe({ axeCorePath: 'node_modules/axe-core/axe.min.js' });
    cy.checkA11y();
    cy.screenshot('applicant-non-creditor-desktop');
    cy.viewport(320, 800);
    cy.document().its('documentElement.scrollWidth').should('be.lte', 320);
    cy.screenshot('applicant-non-creditor-reflow');
  });

  it('AC1. blocks disabled direct entry', { tags: buildTags() }, () => {
    setupApplicantOverview(detailsPath, false);
    route().should('eq', '/access-denied');
  });

  it('AC1. rejects an invalid Applicant account ID', { tags: buildTags() }, () => {
    setupApplicantOverview(detailsPath.replace('11749', 'invalid'));
    route().should('eq', '/error/internal-server');
  });

  it('AC2. loads the Applicant directly and keeps both tabs on the same account', { tags: buildTags() }, () => {
    interceptReads();
    let reads = 0;
    let releaseSummary!: () => void;
    const pendingSummary = new Cypress.Promise<void>((resolve) => {
      releaseSummary = resolve;
    });
    cy.intercept({ pathname: root + '/at-a-glance' }, (request) => {
      if (++reads === 1) {
        request.reply(ok(summary));
        return;
      }
      return pendingSummary.then(() =>
        request.reply(
          ok(
            {
              ...summary,
              applicant: { ...summary.applicant, address: { lines: ['2 Updated Road'] } },
            },
            '"v2"',
          ),
        ),
      );
    }).as('summary');
    setupApplicantOverview();
    cy.wait('@header').its('request.query').should('deep.equal', {});
    cy.wait('@summary').its('request.query').should('deep.equal', {});
    cy.contains('h2', 'Respondent');
    cy.get('#primaryNavigation').should('be.visible');
    cy.contains('a', /^Applicant$/).focus();
    pressDashboardEnter();
    route().should('eq', detailsPath + '#applicant');
    cy.focused().should('have.text', 'Applicant');
    cy.contains('a', 'At a glance').focus();
    pressDashboardEnter();
    route().should('eq', detailsPath);
    cy.focused().should('have.text', 'At a glance');
    cy.get('#applicant-account-heading').should('be.visible');
    cy.contains('p', 'Loading account details')
      .should('be.visible')
      .should(($loading) => {
        const tabs = $loading[0].ownerDocument.querySelector('#applicant-account-tabs')!;
        expect($loading[0].getBoundingClientRect().top, 'loading below tabs').to.be.at.least(
          tabs.getBoundingClientRect().bottom,
        );
      });
    cy.then(() => releaseSummary());
    cy.contains('p', 'Loading account details').should('not.exist');
    cy.press(Cypress.Keyboard.Keys.TAB);
    cy.focused().should('have.text', 'Applicant');
    cy.get('@header.all').should('have.length', 1);
    cy.get('@summary.all').should('have.length', 2);
    cy.contains('2 Updated Road').should('be.visible');
    cy.get('#applicant-account-refresh').should('be.visible');
  });

  it(
    'AC1, AC4. leaves the shared Header failure banner on Approved and opens on a later attempt',
    { tags: buildTags() },
    () => {
      interceptApproved();
      interceptReads();
      let attempts = 0;
      cy.intercept({ pathname: root + '/header-summary' }, (request) => {
        request.reply(
          ++attempts <= 2
            ? { statusCode: 503, body: { retriable: true, operation_id: 'synthetic-applicant-header' } }
            : ok(header),
        );
      }).as('header');
      setupApplicantOverview(approvedPath);
      cy.contains('a', header.accountNumber).click();
      cy.contains('main [role="alert"]', 'There was a problem').should(
        'contain.text',
        'Error code: synthetic-applicant-header',
      );
      route().should('eq', approvedPath);
      cy.get('#applicant-account-tabs').should('not.exist');
      cy.get('@summary.all').should('have.length', 0);
      cy.contains('a', header.accountNumber).click();
      cy.contains('h2', 'Respondent').should('be.visible');
      route().should('eq', detailsPath);
    },
  );

  it('AC4. keeps a malformed Header on Approved with the shared error banner', { tags: buildTags() }, () => {
    interceptApproved();
    cy.intercept({ pathname: root + '/header-summary' }, ok([])).as('header');
    cy.intercept({ pathname: root + '/at-a-glance' }, ok(summary)).as('summary');
    setupApplicantOverview(approvedPath);
    cy.contains('a', header.accountNumber).click();
    cy.wait('@header');
    cy.contains('main [role="alert"]', 'There was a problem').should('be.visible');
    route().should('eq', approvedPath);
    cy.get('#applicant-account-heading').should('not.exist');
    cy.get('@summary.all').should('have.length', 0);
  });

  it('AC2, AC4. opens the Applicant tab without reading its hidden summary', { tags: buildTags() }, () => {
    interceptReads();
    cy.intercept(
      { pathname: root + '/at-a-glance' },
      {
        statusCode: 403,
        body: { retriable: false },
      },
    ).as('hiddenSummary');
    setupApplicantOverview(detailsPath + '#applicant');
    cy.get('#applicant-account-tabs').should('be.visible');
    route().should('eq', detailsPath + '#applicant');
    cy.get('@hiddenSummary.all').should('have.length', 0);
    cy.contains('a', 'At a glance').click();
    cy.wait('@hiddenSummary');
    route().should('eq', '/error/permission-denied');
  });

  it('AC4. uses the shared terminal error route for a terminal Applicant read failure', { tags: buildTags() }, () => {
    const unavailable = { statusCode: 400, body: { status: 400, retriable: false, title: 'Applicant read failed' } };
    cy.intercept({ pathname: root + '/header-summary' }, unavailable);
    cy.intercept({ pathname: root + '/at-a-glance' }, unavailable);
    setupApplicantOverview();
    route().should('eq', '/error/internal-server');
    cy.get('#applicant-account-heading').should('not.exist');
  });

  it(
    'AC4, AC5. leaves the account for Permission Denied after a terminal Refresh failure',
    { tags: buildTags() },
    () => {
      let headers = 0;
      let summaries = 0;
      cy.intercept({ pathname: root + '/header-summary' }, (request) => {
        request.reply(ok(header, ++headers === 1 ? '"v1"' : '"v2"'));
      });
      cy.intercept({ pathname: root + '/at-a-glance' }, (request) => {
        request.reply(
          ++summaries === 1 ? ok(summary, '"v2"') : { statusCode: 403, body: { status: 403, retriable: false } },
        );
      });
      setupApplicantOverview();
      cy.get('#applicant-account-freshness-warning').should('be.focused');
      cy.press(Cypress.Keyboard.Keys.TAB);
      cy.focused().should('have.id', 'applicant-account-refresh');
      pressDashboardEnter();
      route().should('eq', '/error/permission-denied');
      cy.contains('main h1', 'You do not have permission').should('be.visible');
      cy.get('#applicant-account-heading, #applicant-account-tabs, #applicant-account-refresh').should('not.exist');
      cy.get('#applicant-account-freshness-confirmation').should('not.exist');
      cy.document().should((document) => {
        expect(document.activeElement?.id).not.to.equal('applicant-account-refresh');
      });
    },
  );

  it('AC4. keeps the Summary error message and code, then reloads on tab re-entry', { tags: buildTags() }, () => {
    cy.intercept({ pathname: root + '/header-summary' }, ok(header)).as('header');
    let calls = 0;
    cy.intercept({ pathname: root + '/at-a-glance' }, (request) => {
      request.reply(
        ++calls <= 2
          ? { statusCode: 503, body: { retriable: true, operation_id: 'synthetic-applicant-summary' } }
          : ok(summary),
      );
    }).as('summary');
    setupApplicantOverview();
    cy.get('#applicant-account-read-error-summary')
      .should('contain.text', 'There was a problem')
      .and('contain.text', 'Error code: synthetic-applicant-summary')
      .find('button, a')
      .should('not.exist');
    cy.contains('a', /^Applicant$/).click();
    cy.get('#applicant-account-read-error-summary').should('not.exist');
    cy.contains('a', 'At a glance').focus();
    pressDashboardEnter();
    cy.contains('h2', 'Respondent').should('be.visible');
    cy.focused().should('have.text', 'At a glance');
    cy.get('#applicant-account-read-error-summary').should('not.exist');
    cy.get('@header.all').should('have.length', 1);
    cy.get('@summary.all').should('have.length', 3);
  });

  it(
    'AC3, AC7. permits note navigation in the owning unit and returns to the same account',
    { tags: buildTags() },
    () => {
      interceptReads();
      setupApplicantOverview(detailsPath, true, 44, true, 44);
      cy.get('#applicant-account-add-note').click();
      route().should('eq', '/cases/account/applicant/11749/note/add');
      cy.wait('@header');
      cy.wait('@header').its('request.query').should('deep.equal', {});
      cy.contains('h1', 'Add account note');
      cy.get('#primaryNavigation').should('not.exist');
      cy.contains('a', 'Cancel').click();
      route().should('eq', detailsPath);
      cy.contains('h2', 'Respondent');
    },
  );

  it(
    'AC3, AC5. announces delayed note denial and returns to the originating Applicant tab',
    { tags: buildTags() },
    () => {
      interceptReads();
      let headerReads = 0;
      let completeNoteHeader: (() => void) | undefined;
      cy.intercept({ method: 'GET', pathname: root + '/header-summary' }, (request) => {
        if (++headerReads !== 2) {
          request.reply(ok(header));
          return;
        }
        return new Cypress.Promise<void>((resolve) => {
          completeNoteHeader = () => {
            request.reply(ok({ ...header, businessUnitId: 45 }));
            resolve();
          };
        });
      });
      cy.intercept({ method: 'GET', pathname: root }, ok(fullDetails)).as('fullDetails');
      setupApplicantOverview(detailsPath + '#applicant', true, 45, true, 44);
      cy.wait('@fullDetails');
      cy.get('#applicant-account-add-note').click();
      cy.wrap(null).should(() => expect(completeNoteHeader, 'pending note Header').to.be.a('function'));
      route().should('eq', detailsPath + '#applicant');
      cy.get('#note').should('not.exist');
      cy.then(() => completeNoteHeader!());
      route().should('eq', '/cases/account/applicant/11749/note/add/permission-denied');
      cy.contains('h1', 'You do not have permission for this').should('be.focused');
      cy.press(Cypress.Keyboard.Keys.TAB);
      cy.contains('a', 'Go back')
        .should('be.focused')
        .and('have.attr', 'href', detailsPath + '#applicant');
      cy.press(Cypress.Keyboard.Keys.ENTER);
      route().should('eq', detailsPath + '#applicant');
      cy.contains('a', /^Applicant$/).should('have.attr', 'aria-current', 'page');
    },
  );

  it('AC3. hides Add account note when note permission is absent in all units', { tags: buildTags() }, () => {
    interceptReads();
    setupApplicantOverview(detailsPath, true, null);
    cy.contains('h2', 'Respondent');
    cy.get('#applicant-account-add-note').should('not.exist');
  });

  it(
    'AC5, AC8, AC9, AC10. reaches inline Refresh by Tab on entry and confirms matching versions',
    { tags: buildTags() },
    () => {
      let headers = 0;
      let summaries = 0;
      cy.intercept({ pathname: root + '/header-summary' }, (request) => {
        request.reply(ok(header, ++headers === 1 ? '"v1"' : '"v3"'));
      }).as('header');
      cy.intercept({ pathname: root + '/at-a-glance' }, (request) => {
        const refreshed = ++summaries === 2;
        const body = refreshed
          ? { ...summary, applicant: { ...summary.applicant, address: { lines: ['3 Refreshed Road'] } } }
          : summary;
        request.reply(ok(body, refreshed ? '"v3"' : '"v2"'));
      }).as('summary');
      setupApplicantOverview();
      cy.get('#applicant-account-freshness-warning')
        .should('be.focused')
        .and('contain.text', 'Some information on this page may be out of date.')
        .should(($warning) => {
          const heading = $warning[0].ownerDocument.querySelector('#applicant-account-heading')!;
          expect($warning[0].getBoundingClientRect().bottom).to.be.at.most(heading.getBoundingClientRect().top);
        });
      cy.get('opal-lib-moj-alert-content-text a#applicant-account-refresh[role="link"]').should(
        'have.css',
        'display',
        'inline',
      );
      cy.press(Cypress.Keyboard.Keys.TAB);
      cy.focused().should('have.id', 'applicant-account-refresh');
      pressDashboardEnter();
      cy.wait(['@header', '@summary', '@header', '@summary']);
      cy.contains('3 Refreshed Road').should('be.visible');
      cy.get('#applicant-account-freshness-confirmation').should('contain.text', 'Information is up to date');
      cy.get('#applicant-account-freshness-warning').should('not.exist');
      cy.focused().should('have.id', 'applicant-account-freshness-confirmation');
      cy.get('#applicant-account-freshness-confirmation button').click();
      cy.get('#applicant-account-freshness-confirmation').should('not.exist');
    },
  );

  it('AC5, AC9. preserves focus moved to another control during Refresh', { tags: buildTags() }, () => {
    let headers = 0;
    let summaries = 0;
    let completeRefresh: (() => void) | undefined;
    cy.intercept({ pathname: root + '/header-summary' }, (request) => {
      request.reply(ok(header, ++headers === 1 ? '"initial-header"' : '"refreshed"'));
    });
    cy.intercept({ pathname: root + '/at-a-glance' }, (request) => {
      if (++summaries === 1) {
        request.reply(ok(summary, '"initial-summary"'));
        return;
      }
      return new Cypress.Promise<void>((resolve) => {
        completeRefresh = () => {
          request.reply(ok(summary, '"refreshed"'));
          resolve();
        };
      });
    });
    setupApplicantOverview(detailsPath, true, 44, true, 44);
    cy.get('#applicant-account-refresh').click().should('have.attr', 'aria-disabled', 'true');
    cy.get('#applicant-account-add-note').focus();
    cy.wrap(null).should(() => expect(completeRefresh, 'pending summary response').to.be.a('function'));
    cy.then(() => completeRefresh!());
    cy.get('#applicant-account-freshness-confirmation').should('be.visible');
    cy.focused().should('have.id', 'applicant-account-add-note');
  });
});
