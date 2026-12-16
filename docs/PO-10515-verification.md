# PO-10515 RM integration verification

## Change

The RM frontend previously ran authentication and account/permission checks independently.
It now uses the common UI combined guard through a local sequencing adapter, including
nested permission boundaries. SSR carries each incoming request's selected session
cookie to approved local endpoints and returns the common library's SSO redirects as
HTTP 302 responses. TCP and Unix-socket listeners are supported.

Common UI remains at the existing 0.0.125 version. No dependencies, Cypress specs,
functional tests, page styling or telemetry collection rules were changed.

## Behaviour and evidence

| Behaviour                                                                                          | Automated evidence                                                                             |
| -------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Authentication finishes before account and permission loading                                      | `authenticated-route.guard.spec.ts`                                                            |
| Every page/checker authentication entry point blocks unauthenticated user-state calls              | Configured-boundary tests in `authenticated-routing.spec.ts`                                   |
| One underlying authentication request across nested guards; later navigation rechecks              | HTTP-level nested navigation tests in `authenticated-routing.spec.ts`                          |
| Cached and expired user state do not bypass authentication sequencing                              | HTTP-level nested navigation tests                                                             |
| Cancellation cancels the pending check; a later navigation starts a fresh check                    | HTTP-level cancellation test                                                                   |
| RM permission checks still deny an unauthorised signed-in account                                  | Actual draft-access guard chain in `authenticated-routing.spec.ts`                             |
| Signed-in, anonymous and session-mismatch SSR requests remain isolated                             | Real CommonEngine/HttpClient tests in `ssr-session-routing.spec.ts`, over TCP and Unix sockets |
| SSO login/logout become HTTP redirects                                                             | `ssr-response.spec.ts` and SSR routing integration                                             |
| Cookies go only to approved local GET endpoints                                                    | `ssr-session.interceptor.spec.ts`                                                              |
| Socket transport propagates connection failures, aborted responses, invalid JSON and HTTP failures | `ssr-socket-request.spec.ts`                                                                   |
| Dynatrace and prerendering remain compatible                                                       | Built-server `scripts/dynatrace-ssr.test.cjs`: 6 passed                                        |

## Local commands

Tests were executed in an isolated checkout of the RM branch with its locked dependencies.
The tested source changes were then applied to the user's checkout.

- `corepack yarn install --immutable`: passed.
- `corepack yarn test:coverage`: 178 files / 3,803 tests passed after the cancellation follow-up.
- `corepack yarn tsc --noEmit -p tsconfig.spec.json`: passed.
- `corepack yarn lint:ng`: passed.
- `corepack yarn lint:cypress`: passed.
- `corepack yarn prettier`: passed.
- `corepack yarn build:ssr`: passed.
- `node --test scripts/dynatrace-ssr.test.cjs`: 6 passed.
- `env -u ELECTRON_RUN_AS_NODE corepack yarn test:component`: all 48 specs / 1,262 tests passed in Edge.
- The final route-metadata assertion was also checked with
  `corepack yarn test --include='src/app/pages/routing/pages.routes.spec.ts'`.

Earlier test attempts caught and corrected an incorrect test error-route expectation,
a port-zero URL in the Unix-socket fixture, and an unsupported guard-factory mock in
the Angular test bundle. The configuration mock was replaced with HTTP assertions at
actual authentication boundaries. Cypress initially failed to launch because the agent
environment set ELECTRON_RUN_AS_NODE=1; the successful run removed that variable.

The sequencing guard, redirect helper and interceptor have 100% statement, function
and branch coverage. Socket transport statement coverage is 35/36, function coverage
11/12 and branch coverage 10/12. Its 30-second timeout callback and defensive
response metadata fallbacks are not all exercised. No coverage exclusions were added.

## Cancellation review follow-up (16 December 2026)

Review reproduced two failures after authentication had succeeded and navigation was
cancelled while user state was pending: a late 401 still invoked SSO logout, and a
late successful response still invoked permission guards. The async adapter retained
its own subscription through firstValueFrom after Angular unsubscribed.

The adapter now returns an observable sequence with deferred guard invocation and
first-result handling. Angular cancellation tears down its subscriptions. New routed
HTTP tests cover both late user-state outcomes and a pending promise guard resolving
after cancellation. Additional tests retain UrlTree/RedirectCommand results and only
consume the first result of observable guards. All 3,803 unit tests passed with coverage.
The first follow-up check found new unit tests outside their describe block; that test
scoping error was corrected before the passing full run. No test assertions were relaxed.

## Remaining verification

The external Sonar new-code quality gate and deployed Test environment behaviour are
pending; local coverage is not equivalent to the external gate. This change must not
be represented as agent-complete for release until the required external evidence is
available under the repository Definition of Done.

After deployment, verify signed-out and signed-in dashboard/draft deep links, child
navigation and session expiry on RM. Compare equivalent Application Insights time
windows and traffic, filtered to opal-rm-frontend. Expected: failed/false authentication
prevents user-state lookups; valid sessions retain access and permission checks remain
enforced. An authentication endpoint 401 can remain expected for an expired session.

No visible UI or form behaviour was changed, so before/after screenshots and new UI
accessibility scenarios are not applicable. The existing component suite passed.
No dependencies or vulnerability suppressions were added. No commit, push or deployment
was performed. Telemetry duplication is outside the agreed scope.
