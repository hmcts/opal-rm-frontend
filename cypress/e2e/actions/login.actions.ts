import { setFixtureLogin } from '../../support/fixture-login';
import { LoginLocators as L } from '../../shared/selectors/login.locators';
import { createScopedLogger } from '../../support/utils/log.helper';
import { isLocalOrPrEnvironment } from './auth-environment.actions';

const log = createScopedLogger('LoginActions');
const DASHBOARD_PATH_PATTERN = /^\/dashboard(\/[a-z-]+)?$/;

const waitForDashboardLanding = () => {
  cy.location('pathname', { timeout: 20_000 }).should('match', DASHBOARD_PATH_PATTERN);
  cy.get(L.accountNavigationLink, { timeout: 20_000 }).should('contain.text', 'Sign out');
};

/** Restores the actor's validated cookies for UI or API requests. */
export function restoreAuthenticatedSession(email: string): void {
  const password = Cypress.env('CYPRESS_TEST_PASSWORD') || '';
  log('action', 'Logging in');

  cy.then(() => setFixtureLogin(undefined));
  cy.session(
    email,
    () => {
      cy.visit('/');

      cy.location('href').then((href) => {
        if (isLocalOrPrEnvironment()) {
          log('navigate', 'Using the local sign-in stub', { href });
          cy.get(L.usernameInput, { timeout: 20_000 })
            .should('be.visible')
            .clear()
            .type(email, { delay: 0, log: false });
          cy.get(L.submitBtn, { timeout: 20_000 }).click();
          assertSignOutLinkVisible();
          return;
        }

        log('navigate', 'Using Microsoft SSO', { href });
        cy.origin('https://login.microsoftonline.com', { args: { email, password } }, ({ email, password }) => {
          cy.get('input[type="email"]', { timeout: 12_000 }).type(email, { delay: 0, log: false });
          cy.get('input[type="submit"]').click();
          cy.get('input[type="password"]', { timeout: 12_000 }).type(password, { log: false, delay: 0 });
          cy.get('input[type="submit"]').click();
          cy.get('#idBtn_Back', { timeout: 12_000 }).click();
        });

        assertSignOutLinkVisible();
      });
    },
    {
      cacheAcrossSpecs: true,
      validate() {
        setFixtureLogin(undefined);
        cy.request({
          method: 'GET',
          url: '/sso/authenticated',
          failOnStatusCode: false,
        }).then(({ status, body, headers }) => {
          expect(status).to.eq(200);
          expect(body).to.eq(true);
          setFixtureLogin(headers['x-opal-login']);
        });
      },
    },
  );
}

/** Authenticates without requiring an enabled dashboard section. */
export function performAuthentication(email: string): void {
  restoreAuthenticatedSession(email);
  cy.visit('/');
  assertSignOutLinkVisible();
}

/** Authenticates and requires a released dashboard for journey setup. */
export function performLogin(email: string): void {
  performAuthentication(email);
  waitForDashboardLanding();
}

export function assertSignOutLinkVisible(): void {
  log('assert', 'Checking the sign out link is visible');
  cy.get(L.accountNavigationLink, { timeout: 20_000 }).should('be.visible').and('contain.text', 'Sign out');
}

export function assertDashboardLandingPage(): void {
  log('assert', 'Checking the dashboard landing page');
  cy.location('pathname', { timeout: 20_000 }).should('match', DASHBOARD_PATH_PATTERN);
}

export function signOut(): void {
  cy.then(() => setFixtureLogin(undefined));
  log('action', 'Signing out from the header');

  cy.contains(L.accountNavigationLink, 'Sign out', { timeout: 20_000 }).click();
}

export function assertSignInPageVisible(): void {
  log('assert', 'Checking the OPAL sign-in page is shown');
  const isLocalOrPr = isLocalOrPrEnvironment();

  cy.location('href', { timeout: 20_000 }).then((href) => {
    if (isLocalOrPr) {
      cy.location('pathname', { timeout: 20_000 }).should('eq', '/sign-in');
      cy.get(L.signInHeading, { timeout: 20_000 }).should('contain.text', 'Sign in');
      cy.get(L.usernameInput, { timeout: 20_000 }).should('be.visible');
      return;
    }

    expect(href).to.include('login.microsoftonline.com');
  });
}
