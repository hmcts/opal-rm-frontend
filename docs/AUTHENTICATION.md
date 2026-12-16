# Authentication and SSR

RM uses the common UI library's `authenticatedAccountGuard` through
`authenticatedRouteGuard`. The adapter completes authentication and account loading
before invoking feature-flag and permission guards. Separate entries in an Angular
`canActivate` or `canActivateChild` array do not establish request sequencing.

Use the adapter for page entry points and child boundaries whose permission checks
load user state. Preserve existing route providers, permission data, flow guards and
unsaved-change guards. The common library shares authentication within a navigation,
rechecks on later navigations and isolates server application instances. The adapter
returns an observable so router cancellation unsubscribes from pending guard results.
A late user-state response cannot trigger session-mismatch recovery for a cancelled
navigation. Already-running promises cannot be aborted, but their late results do not
start subsequent guards.

During SSR, the server supplies a session context for each render. Only the configured
session cookie is forwarded, for approved local GET endpoints: authentication, logout,
user state, and the user/maintenance service proxies. Absolute external URLs and
redirect responses cannot forward the cookie to another host. Unix-socket listeners
use the local socket transport. The browser has no SSR context.

The common library records SSO login/logout requests through `SERVER_SSO_REDIRECT`.
The server turns these into HTTP 302 responses. A valid session retains its account;
a user-state 401 after successful authentication invokes session-mismatch recovery.
Dynatrace and prerendered document selection remain in the existing render path.

Verification:

- `corepack yarn test:coverage`: includes actual RM guard-boundary checks, HTTP-level
  nested navigation with cached and expired user state, cancellation, and concurrent
  authenticated/anonymous SSR over both TCP and Unix sockets.
- `corepack yarn build:ssr`
- `node --test scripts/dynatrace-ssr.test.cjs`: checks the built server's existing
  Dynatrace and prerendering behaviour.

After deployment, exercise signed-out and signed-in dashboard and draft deep links,
child navigation, and session expiry. In Application Insights, filter to
`opal-rm-frontend` and compare equivalent periods and traffic. Unauthenticated
`/sso/authenticated` responses may still return 401; user-state requests must wait
for successful authentication. Telemetry duplication is outside this change.
