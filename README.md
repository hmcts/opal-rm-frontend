# OPAL RM Frontend

This is an [Angular SSR](https://angular.dev/guide/ssr) application. There are two main reasons for this:

- the web server for when the app is deployed in Kubernetes.

- to proxy API requests to internally-facing backend API services, such as the [opal-maintenance-service](https://github.com/hmcts/opal-maintenance-service).

## Contents

- [Getting Started](#getting-started)
- [Shared Codex Skills](#shared-codex-skills)
- [Local Development Strategy](#local-development-strategy)
- [Production Server](#5-production-server)
- [Dynatrace runtime configuration](#dynatrace-runtime-configuration)
- [Jenkins build notifications in Teams](#jenkins-build-notifications-in-teams)
- [Running Unit Tests](#running-unit-tests)
- [Running End-to-End Tests](#running-end-to-end-tests)
- [Accessibility Tests](#running-accessibility-tests)
- [Maintenance reference data](#maintenance-reference-data)
- [Account Details](#account-details)
- [OpenAPI Reference Models](#openapi-reference-models)
- [Switching Between Local and Published Common Libraries](#switching-between-local-and-published-common-libraries)

## Getting Started

### Prerequisites

Running the application requires the following tools to be installed in your environment:

- [Node.js](https://nodejs.org/) `^20.19.0` or `^22.12.0` or `>=24.0.0` (use `.nvmrc`, currently `24.13.0`).

- [yarn](https://yarnpkg.com/) v4

- [Docker](https://www.docker.com)

### Install Dependencies

Install dependencies by executing the following command:

```bash

yarn

```

### Shared Codex Skills

Shared Codex skills for Opal frontend work live in the sibling `opal-dev-agent-skills` repository. After cloning or updating this repository, run:

```bash
cd ../opal-dev-agent-skills
./scripts/frontend/sync-codex-skills.sh
```

This pulls the latest shared skills and installs Codex-only symlinks for the shared `frontend` and `general` skill folders into `.codex/skills/` for both `opal-frontend` and `opal-rm-frontend`, including `opal-frontend-vitest-guard` for Angular/Vitest unit-test work. The `.codex/skills/` directory is gitignored so developers can also keep local-only skills without pushing them to GitHub.

### Local Development Strategy

#### 1. Clone Backend Repositories

**IMPORTANT:** All repositories must be cloned into the same parent directory. For example, if you have a `GitHub` folder in your `Documents` directory, all of the following repositories should be cloned directly inside that `GitHub` folder:

```
Documents/
└── GitHub/
  ├── opal-shared-infrastructure/
  ├── opal-maintenance-service/
  ├── opal-user-service/
  └── opal-rm-frontend/
```

Clone the [opal-shared-infrastructure](https://github.com/hmcts/opal-shared-infrastructure) repository and follow the instructions in there to get it up and running. This is required by the backend repositories.
Clone the [opal-maintenance-service](https://github.com/hmcts/opal-maintenance-service) repository and follow the instructions in there to get it up and running. This is required by the front end to make local Maintenance API requests.
Clone the [opal-user-service](https://github.com/hmcts/opal-user-service) repository and follow the instructions in there to get it up and running. This is required by the front end to make local User API requests.

#### 2. Clone opal-frontend-common-ui-lib

Clone the [opal-frontend-common-ui-lib](https://github.com/hmcts/opal-frontend-common-ui-lib) repository and run:

```bash
yarn
yarn pack:local
```

This is required if you want to develop the frontend against the local version of the UI library using `yarn dev:local-lib:ssr`. It generates a local `.tgz` package in the repository root.

#### 3. Clone opal-frontend-common-node-lib

Clone the [opal-frontend-common-node-lib](https://github.com/hmcts/opal-frontend-common-node-lib) repository and run:

```bash
yarn
yarn pack:local
```

This is required if you want to develop the frontend against the local version of the Node library using `yarn dev:local-lib:ssr`. It generates a local `.tgz` package in the repository root.

#### 4. Development server

There are two ways to run the Angular SSR application depending on whether you are developing against local or published versions of the common libraries:

- To use the **published** versions of the libraries:

  ```bash
  yarn dev:ssr
  ```

  This starts the SSR dev server using the versions pinned in your `package.json`/`yarn.lock`. No packages are reinstalled.

- To use **local** versions of the libraries:

  First, ensure you've run `yarn pack:local` in both libraries and set the environment variables:

  ```bash
  export COMMON_UI_LIB_PATH="[INSERT PATH TO COMMON UI LIB REPOSITORY ROOT]"
  export COMMON_NODE_LIB_PATH="[INSERT PATH TO COMMON NODE LIB REPOSITORY ROOT]"
  ```

  **Ensure you've run `yarn pack:local` in both libraries and exported the environment variables before running this command.**

  Then run:

  ```bash
  yarn dev:local-lib:ssr
  ```

  This will install local `.tgz` packages and start the SSR dev server with those versions.

The application's home page will be available at **http://localhost:5200**.

**Note** this is running the [Angular SSR](https://angular.dev/guide/ssr) application and expects the [opal-maintenance-service](https://github.com/hmcts/opal-maintenance-service) and [opal-user-service](https://github.com/hmcts/opal-user-service) to also be running locally to function correctly.

#### 5. Production server

There are two options depending on whether you're working with local or published versions of the common libraries. This command builds the [Angular SSR](https://angular.dev/guide/ssr) application for production and serves it. You will **not** have hot reloading in this mode.

- To build and serve the application using the **published** libraries:

  ```bash
  yarn build:serve:ssr
  ```

  This will:
  - Build the application for production using the versions pinned in your `package.json`/`yarn.lock`
  - Serve it on **http://localhost:5000**

- To build and serve the application using **local** libraries:

  First, ensure you've run `yarn pack:local` in both common libraries and set the environment variables:

  ```bash
  export COMMON_UI_LIB_PATH="[INSERT PATH TO COMMON UI LIB REPOSITORY ROOT]"
  export COMMON_NODE_LIB_PATH="[INSERT PATH TO COMMON NODE LIB REPOSITORY ROOT]"
  ```

  **Ensure you've run `yarn pack:local` in both libraries and exported the environment variables before running this command.**

  Then run:

  ```bash
  yarn build:serve:local-lib:ssr
  ```

  This will:
  - Install local `.tgz` packages for the common libraries
  - Build the application for production
  - Serve it on **http://localhost:5000**

The application's home page will be available at **http://localhost:5000**.

**Note** this is running the [Angular SSR](https://angular.dev/guide/ssr) application and expects the [opal-maintenance-service](https://github.com/hmcts/opal-maintenance-service) and [opal-user-service](https://github.com/hmcts/opal-user-service) to also be running locally to function correctly.

#### 6. Redis (Optional)

By default Redis is disabled for local development. If desired, start up a Redis instance locally:

```bash

docker run -p 6379:6379 -it redis/redis-stack-server:latest

```

And enable Redis integration within the application by setting the environment variable `FEATURES_REDIS_ENABLED` to `true`. The application will connect to Redis on the next startup.

#### 7. Launch Darkly (Optional)

By default Launch Darkly is disabled by default for local development. To enable set the following environment variables. Replace `XXXXXXXXXXXX` with the project client id.

```bash

export FEATURES_LAUNCH_DARKLY_ENABLED=true
export LAUNCH_DARKLY_CLIENT_ID=XXXXXXXXXXXX

```

The streaming of flags is disabled by default, if you would like to enable set the following environment variable.

```bash

export FEATURES_LAUNCH_DARKLY_STREAM=true

```

#### 8. Local feature flag overrides

Feature flag defaults are configured in `config/default.json` under `features.feature-flags`.

The `override` setting controls where the UI gets its feature flags from:

- `false` means Launch Darkly is used.
- `true` means the UI uses the configured `releases` values instead of Launch Darkly.

For local development, set `FEATURE_FLAGS_OVERRIDE` to `true` and set the release flags you need. The environment variable mappings are defined in `config/custom-environment-variables.json`, so these can be exported from your shell, including `~/.zshrc`.

For example:

```bash

export FEATURE_FLAGS_OVERRIDE=true
export RELEASE_1A_ENABLED=true
export RELEASE_1B_ENABLED=true

```

After updating `~/.zshrc`, reload your shell or run:

```bash

source ~/.zshrc
yarn dev:ssr

```

Leave `FEATURE_FLAGS_OVERRIDE` unset or set to `false` in deployed environments so Launch Darkly remains the source of truth.

## Dynatrace runtime configuration

The SSR server reads `DYNATRACE_ENABLED` and `DYNATRACE_SCRIPT_URL` at startup. Dynatrace is off by default. To add the asynchronous script to the rendered `<head>`, set `DYNATRACE_ENABLED=true` and set `DYNATRACE_SCRIPT_URL` to the complete HTTPS `.js` URL supplied for that environment on a `dynatrace.com` subdomain. The server omits the script if the flag is disabled or the URL is missing or invalid.

The base Helm values set the flag to `false` and the URL to an empty string. Set both variables through the deployment values for each environment where monitoring is needed. The development and staging Helm templates accept both variables.

After `yarn build:ssr`, run `node --test scripts/dynatrace-ssr.test.cjs` to check the rendered HTML locally.

Confirm the script URL, ingestion endpoints and automatic-start setting with the Dynatrace team before enabling monitoring. After deployment, check the rendered page source for the script in `<head>`, use the browser's Network panel to verify that the script and ingestion requests succeed, and confirm telemetry in the intended Dynatrace environment. With monitoring off, verify that the script is absent from the rendered page source.

## Build

Run `yarn build:ssr` to build the project. The build artifacts will be stored in the `dist/opal-rm-frontend` directory. This compiles both the node.js server-side code and angular code.

## Jenkins build notifications in Teams

RM and OPAL use the same Teams channels. RM cards identify the service and link to its Jenkins build. Configure these repository Actions secrets with the corresponding Teams workflow URLs.

| Actions secret                      | What the channel receives                                          |
| ----------------------------------- | ------------------------------------------------------------------ |
| `OPAL_MASTER_ALERT_TEAMS_WEBHOOK`   | Master failures (including failed reruns), recoveries and aborts.  |
| `OPAL_MASTER_BUILDS_TEAMS_WEBHOOK`  | Every completed RM master build, including routine successes.      |
| `OPAL_NIGHTLY_BUILDS_TEAMS_WEBHOOK` | Completed RM nightly results, including unstable and aborted runs. |

Keep the repository variable `OPAL_MASTER_ALERT_REPORT_ALL_BUILDS` set to `false` to match OPAL. This is also the default when the variable is unset.

The master reporter reads the Jenkins commit status on GitHub. The nightly job uses its existing `GIT_CREDENTIALS_ID` to send an `opal-nightly-build` repository dispatch to `hmcts/opal-rm-frontend`. Both reporters accept events from the HMCTS Jenkins GitHub App (`hmcts-jenkins-cnp[bot]`). Verify that the nightly credential can dispatch to this repository as that app. GitHub runs the reporting workflows from its default branch.

Master cards show elapsed time from the first Jenkins running status for the numbered build to its final GitHub status. Nightly cards use the duration supplied by Jenkins. If timing is unavailable, the card still reports the result.

If GitHub cannot confirm which master build is current, a verified failed build still goes to both master feeds. The card identifies the build number and directs readers to Jenkins for the latest result. A Teams webhook must return HTTP 2xx to count as accepted. A redirect fails the reporting step.

After merging and configuring the secrets, check the reporting step for the next completed master and nightly builds, then confirm the RM card appeared in the expected Teams channel. If a webhook accepted the card but it did not appear, check the run history in Teams Workflows.

## Maintenance reference data

The Maintenance client shares a pending GET and reuses a usable response within one application instance.
Each server render has its own cache. The browser keeps no copy in persistent storage.

| Lookup | Values that identify a response |
| --- | --- |
| Countries | Active, inactive or all countries |
| Major Creditors | Business unit and the central authority and active filters. Leaving out either filter differs from setting it to false. |
| Applications | The Create Casefile group and the active filter |
| Results | The order term and active filters, both true |
| Result detail | The exact Result ID, including case and spaces |

Countries and Applications default to active records. Passing `null` requests all records. The client keeps the
provider's order and data. Each case adds its own saved options separately. Empty lists, unmatched creditor lists,
missing or mismatched Results, failed requests and cancelled reads can be requested again. If a page rejects the
title or parameters of a Result, the next attempt can fetch a corrected definition.

Order Details requests fresh active Applications on every entry. Check case details reuses that list when
available. Order term selection reuses a Results list only if every row has a non-blank ID and title.
The selector shows usable options in their original order. An empty list shows the empty state. If a non-empty
list has no usable rows, the selector offers Retry and disables Continue. Reopening the selector after a
malformed list fetches fresh Results. Retry always requests a fresh list.

Before replacing a rejected case, the application fetches fresh active Countries, Applications, Major Creditors
for the draft's business unit and order term Results. It checks the selections before sending the replacement.
A failed refresh leaves no earlier response to fall back on.

The cache survives navigation through the dashboard. Signing out, gaining, losing or changing the authenticated
active user, or destroying the service clears all five lookups. Account reads, the current Central Authorities
for an account change, drafts, counts, permissions and writes always bypass this cache.

## Account Details

[Page routes](src/app/pages/routing/pages.routes.ts) load the account shell and its
[child routes](src/app/flows/cases/cases-account/routing/cases-account.routes.ts) on demand. Each account
has its own providers and tabs. The six Change editors and Add Account Note sit beside the details pages.
The three supported account types share the Note route helper. The global permission-denied route remains
ahead of Common UI in [app.routes.ts](src/app/app.routes.ts).

If a user returns to a denied Change case type action through browser history, the route resolves the
original tab before the page opens. Go back restores that tab even after leaving Account Details. After direct
entry, a reload or an invalid tab, Go back opens At a glance.

Like Fines, RM uses a thin router outlet at `cases/account`. It handles the browser leave warning once, using
the active editor's current dirty state. The in-app guard uses the same state and the Common UI confirmation.
It waits for a pending Save to finish. Success clears the warning. A recoverable failure keeps the edit.

| Editor | When leaving triggers a warning |
| --- | --- |
| Respondent, Applicant individual and Applicant organisation | Values differ from when the editor opened. Restoring all values clears the warning. Replacing a saved alias with the same text still triggers it because the new row loses the saved ID. |
| Authority | Either reference or the selected authority has changed, typed text is unresolved, or a confirmed selection has been lost. Restoring both references and the original selection (including an empty selection) clears the warning. |
| Minor Creditor | Current values differ from the snapshot taken when the form opened. |
| Comment | The trimmed comment differs from the original. |
| Case Type | The selection differs from the Header value. |
| Add account note on Respondent, Applicant or Minor Creditor | The input contains any characters, including spaces. Clearing the field removes the warning. |

Unconfirmed country autocomplete text is outside the comparison until the choice updates the form.

Account editors own writes and return navigation. Create Casefile shares the party and Authority forms and
saves to its draft. Surviving account aliases keep their IDs and sequences. Create Casefile and amendment
requests send only names and a sequence based on each alias's position.

Like Fines, all four pages share one summary header. A Refresh warning or confirmation comes first, followed by
any Save receipt, both before the native `<header>`. On a stale return, Tab reaches Refresh before the receipt's
Dismiss button. The `<header>` contains the account tag, number, heading and available actions, then the payout
or Respondent metrics and a decorative divider hidden from screen readers. Respondent shows the divider only
with metrics.

Each page owns its read errors, actions and tabs. Respondent keeps Header and active-tab errors above the
Refresh message and keeps the page mounted during navigation. If access becomes unavailable, the column is
inert. Applicant and both creditor pages put Header and At a glance errors between the header and tabs.
During entry or departure they hide read feedback and tabs, retaining the fallback heading and divider.
They remove the column if access becomes unavailable. Applicant and Creditor detail errors stay below the tabs.

Major Creditor is read-only. In the owning business unit, permission 7 controls maintenance and 32
controls adding notes independently. After a recoverable note conflict, RM reads the Header once and keeps
the text. If the read fails, use Refresh before saving. Only an explicit Save sends the note again.

Fines uses a payload version. RM confirms Refresh only when the Header and active tab both succeed with
matching strong HTTP ETags. Switching tabs clears the previous Refresh confirmation independently of Save
receipts. An empty fragment returns to At a glance.

Common UI 0.0.130 provides the page header slots and confirmation wording. Its account base classes take
snapshots or expect transformed data and can report success before the active read settles. Its tab helper
filters out empty fragments and its synchronous guard cannot wait for a write. RM keeps its own handling of
current permissions and identity, superseded reads, cancelled navigation, focus and pending saves.

## OpenAPI reference models

- Run `yarn generate:openapi` to download the maintenance service's OpenAPI type definitions from its Git repository and emit a reference-only TypeScript client to `openapi/generated/api-client`.
- The merged specification is written locally to `openapi/opal-merged.yaml` while the command runs. Both the merged YAML and generated client output are gitignored.
- This workflow is for contract inspection only. Do not import anything from `openapi/generated/api-client` into runtime application code.

## Code style

We use [ESLint](https://github.com/typescript-eslint/typescript-eslint) and [Prettier](https://prettier.io/)

Running the linting:

```bash

yarn lint

```

You can fix prettier formatting issues using:

```bash

yarn  prettier:fix

```

There is a custom lint rule for member ordering to ensure members in the code are ordered in the following format:

```json
[
  "private-static-field",
  "protected-static-field",
  "public-static-field",
  "private-instance-field",
  "protected-instance-field",
  "public-instance-field",
  "constructor",
  "private-static-method",
  "protected-static-method",
  "public-static-method",
  "private-instance-method",
  "protected-instance-method",
  "public-instance-method"
]
```

## Running unit tests

Run `yarn test` to execute the unit tests via [Vitest](https://vitest.dev/).

Run `yarn test:watch` to execute unit tests in watch mode.

To check code coverage, run `yarn test:coverage`.
Code coverage can then be found in the `coverage` folder of the repository locally.

## Running end-to-end tests

We are using [cypress](https://www.cypress.io/) for our end-to-end tests (Cucumber `.feature` files).

### Prerequisites

- Start the SSR app locally. The default base URL is `http://localhost:5000/`.
- Override the base URL with `TEST_URL` if needed, for example when running against a deployed environment.
- Generic test runs default to `edge`. In CI, the pipeline falls back to `chrome` if Edge is unavailable. Explicit browser runs still fail if the requested browser is not installed.
- The starter repository keeps only the dashboard-level flow, so the Cypress coverage here focuses on sign-in, sign-out, and landing on `/dashboard`.

### Opal mode (default)

Run `yarn test:smoke` to execute the end-to-end smoke tests in Opal mode.

```bash

yarn test:smoke

```

See [Cypress release selection](docs/CYPRESS_RELEASE_SELECTION.md) for release folders, tags, and run commands, and
[Extended test runs](docs/EXTENDED_TEST_RUNS.md) for the shared `@extendedTest` policy.

Run `yarn test:functional` to execute the end-to-end functional tests in Opal mode.

```bash

yarn test:functional

```

To filter scenarios by tag locally, set `TAGS` and use the tagged runner:

```bash

TAGS=@UAT-Technical yarn test:functional:tags

```

Run `yarn test:component` to execute the Cypress component suite.

The PO-10623 rejected-amendment pair keeps six functional and six accessibility live examples with explicit
resubmission, retry, stale-recovery and protected-entry outcomes. Its Flow owns fresh fixture/authentication state
and inputter/checker sequencing; page Actions share that one feature-local session and retain receipt, aggregate,
provider, DOM, permission and no-replay evidence. Compound business `Then` clauses run the detailed outcome once.
The two rejected support specs exercise synthetic boundaries and failure sensitivity; they do not establish live
backend permissions or cleanup readiness. Discovery proves bindings only. Follow the
[owned rejected amendment guide](docs/CYPRESS_E2E_TESTING.md#po-10623-owned-rejected-amendment) for the separate
controlled regressions, twelve-example discovery and externally verified live prerequisites.

All three top-level runners accept:

- `--browser=<chrome|edge|firefox>` for an explicit browser
- `--mode=<opal|legacy>` for suite mode selection
- `--parallel` or `--serial` to override the default execution style

Examples:

```bash

yarn test:component --browser=chrome --parallel
yarn test:smoke --mode=legacy --serial
yarn test:functional --browser=firefox --mode=opal --parallel

```

### Legacy app mode

To run the UAT-Technical-tagged functional tests against legacy app mode locally:
This keeps the functional suite on the normal OPAL spec tree and only switches the app/helpers into legacy mode.

```bash

yarn test:functional:uat_legacy

```

### Dev-JCDE (CI / PR builds)

For PR builds, the `enable_legacy_mode` label switches the dev environment to legacy mode and points the legacy gateway at JCDE. When legacy mode is enabled in CI, you must also provide a `run_tag:<expression>` label, for example `run_tag:@UAT-Technical`, to scope the suite. The pipeline always appends `not @skip`.

### Debugging

Run `yarn cypress` to open the Cypress console.

```bash

yarn cypress

```

### Reports

After a clean run, artifacts and reports are written to `functional-output/` and `smoke-output/`.
Replace `<browser>` with `chrome`, `edge`, or `firefox`.

```text
functional-output/
  component/
    <browser>/
      html/
        component-report.html
        assets/...
      json/
        .jsons/
          mochawesome*.json
      junit/
        component-test-output-*.xml
      screenshots/...
  prod/
    <browser>/
      opal-mode-test-output-*.xml
      <browser>-test-result.xml
      cucumber/
        OPAL-report-*.ndjson
        <browser>-report.ndjson
        <browser>-report.html
      legacy/
        legacy-mode-test-output-*.xml
        legacy-test-result.xml
        cucumber/
          LEGACY-report-*.ndjson
          legacy-report.ndjson
          legacy-report.html
  screenshots/
    <browser>/...
    <browser>/legacy/...
  videos/...
  zephyr/
    cypress-report-1.json
    cucumber-report.json
    temp/...

smoke-output/
  prod/
    <browser>/
      opal-mode-test-output-*.xml
      <browser>-test-result.xml
      cucumber/
        OPAL-report-*.ndjson
        smoke-report.ndjson
        smoke-report.html
      legacy/
        legacy-mode-test-output-*.xml
        legacy-test-result.xml
        cucumber/
          LEGACY-report-*.ndjson
          legacy-report.ndjson
          legacy-report.html
  screenshots/
    <browser>/...
    <browser>/legacy/...
  zephyr/
    cucumber-report.json
```

Notes:

- `functional-output/component/<browser>/json/.jsons/` is the raw Mochawesome JSON used to build `html/component-report.html`.
- `functional-output/prod/<browser>/legacy/` and `smoke-output/prod/<browser>/legacy/` are only created for legacy-mode runs.
- `videos/` is only expected when using `yarn test:functionalOpalVideo`.
- These older component paths should not be recreated on a clean run: `functional-output/component-report/`, `functional-output/component-html/`, and `functional-output/prod/<browser>/component/`.

## Running accessibility tests

We are using [axe-core](https://github.com/dequelabs/axe-core) and [cypress-axe](https://github.com/component-driven/cypress-axe) to check the accessibility.
Run the production server and once running you can run the smoke or functional test commands.

> See [opal-frontend-common-ui-lib](https://github.com/hmcts/opal-frontend-common-ui-lib) and [opal-frontend-common-node-lib](https://github.com/hmcts/opal-frontend-common-node-lib) for usage and build instructions.

## Switching Between Local and Published Common Libraries

This project supports switching between local and published versions of the `opal-frontend-common`, `opal-frontend-common-node`, and `opal-frontend-common-cypress` libraries using the following scripts:

### Switching to Local Versions

First, ensure you've run `yarn pack:local` in the library repos you want to use locally and exported the repository root paths (where the `.tgz` files are created):

```bash
# In your shell config file (.zshrc, .bash_profile, etc.)
export COMMON_UI_LIB_PATH="[INSERT PATH TO COMMON UI LIB FOLDER]"
export COMMON_NODE_LIB_PATH="[INSERT PATH TO COMMON NODE LIB FOLDER]"
export COMMON_CYPRESS_LIB_PATH="[INSERT PATH TO COMMON CYPRESS LIB FOLDER]"
```

Then, run the following scripts:

```bash
yarn import:local:common-ui-lib
yarn import:local:common-node-lib
yarn import:local:common-cypress-lib
```

These commands will remove the published versions and install local `.tgz` packages from each configured path.

### Switching to Published Versions

If you have installed local `.tgz` packages and want to return to npm-published packages, first ensure your `package.json` dependencies are semver values (not `file:` tarball paths), then reinstall.

```bash
yarn add @hmcts/opal-frontend-common@<VERSION> @hmcts/opal-frontend-common-node@<VERSION>
yarn add --dev @hmcts/opal-frontend-common-cypress@<VERSION>
yarn install
```

You can also use:

```bash
yarn import:published:common-ui-lib
yarn import:published:common-node-lib
yarn import:published:common-cypress-lib
```

These scripts read the target version from package.json.
If package.json still contains `file:...tgz` values, they will reinstall local tarballs rather than npm-published versions.

This is useful when you're no longer working on the libraries directly or want to verify against the published versions that your project is pinned to.

**Note:** Version upgrades should come via Renovate PRs. These commands do **not** upgrade to the latest; they reinstall the exact versions specified in `package.json`. For extra safety in CI, consider using `yarn install --immutable` to prevent lockfile drift.

**Platform note:** `import:*` scripts use Unix shell commands (`rm`, `ls`, `grep`) and are intended for macOS/Linux environments.

## Angular code scaffolding

Run `yarn ng generate component component-name` to generate a new component. You can also use `yarn ng generate directive|pipe|service|class|guard|interface|enum|module`.

Note the requirement for prefixing the `ng` commands with `yarn`

## Angular code LLM prompts

https://angular.dev/ai/develop-with-ai

Paste the following prompt into your AI assistant of choice.

```markdown
You are an expert in TypeScript, Angular, and scalable web application development. You write maintainable, performant, and accessible code following Angular and TypeScript best practices.

## TypeScript Best Practices

- Use strict type checking
- Prefer type inference when the type is obvious
- Avoid the `any` type; use `unknown` when type is uncertain

## Angular Best Practices

- Always use standalone components over NgModules
- Do NOT set `standalone: true` inside the `@Component`, `@Directive` and `@Pipe` decorators
- Use signals for state management
- Implement lazy loading for feature routes
- Use `NgOptimizedImage` for all static images.
- Do NOT use the `@HostBinding` and `@HostListener` decorators. Put host bindings inside the `host` object of the `@Component` or `@Directive` decorator instead

## Components

- Keep components small and focused on a single responsibility
- Use `input()` and `output()` functions instead of decorators
- Use `computed()` for derived state
- Set `changeDetection: ChangeDetectionStrategy.OnPush` in `@Component` decorator
- Prefer inline templates for small components
- Prefer Reactive forms instead of Template-driven ones
- Do NOT use `ngClass`, use `class` bindings instead
- DO NOT use `ngStyle`, use `style` bindings instead

## State Management

- Use signals for local component state
- Use `computed()` for derived state
- Keep state transformations pure and predictable
- Do NOT use `mutate` on signals, use `update` or `set` instead

## Templates

- Keep templates simple and avoid complex logic
- Use native control flow (`@if`, `@for`, `@switch`) instead of `*ngIf`, `*ngFor`, `*ngSwitch`
- Use the async pipe to handle observables

## Services

- Design services around a single responsibility
- Use the `providedIn: 'root'` option for singleton services
- Use the `inject()` function instead of constructor injection
```

## 💡 Copilot Prompt Examples for Angular MCP

### 📘 1. Ask for Documentation Help

**Prompt:**

> “How do Angular signals work?”

**What Copilot does:**  
Calls `search_documentation("signals")` and returns official Angular documentation context.

---

### 🧱 2. Generate Code

**Prompt:**

> “Generate a service for user authentication”

**What Copilot does:**  
Runs `ng generate service user-auth` through the MCP server — adds the file in the correct directory.

---

### 📚 3. Get Project File Structure

**Prompt:**

> “List all Angular modules in this project”

**What Copilot does:**  
Uses `list_projects` and `get_file_tree` to find and display modules across the workspace.

---

### 🧭 4. Navigate Routing Setup

**Prompt:**

> “What routes are defined in this app?”

**What Copilot does:**  
Parses routing modules and shows route paths, guards, and lazy-loaded modules.

---

### 🧹 5. Refactor with AI Help

**Prompt:**

> “Convert this component to use the standalone API”

**What Copilot does:**  
Updates component metadata with `standalone: true`, refactors imports, and removes old NgModule references.

---

### 🛠️ 6. Add Angular Libraries

**Prompt:**

> “Add Angular Material”

**What Copilot does:**  
Triggers `ng add @angular/material` to install the package and configure animations + theming.

# Zephyr Automation

Zephyr Automation is a tool for integrating test results and ticket management between Zephyr, Jira, and test frameworks (Cucumber, Cypress). It automates the creation and updating of Jira tickets and Zephyr executions based on test reports.

RM uses the Zephyr Node client 2.0.0 and the bundled Java CLI 2.0.3 to publish to Project Opal (`PO`, Jira Cloud ID `10013`). The default Jira component is `opal-rm-frontend`. Before live publication, confirm the component exists in that project and the automation account can use it.

Nightly Jenkins loads `JIRA_AUTH_TOKEN`, `JIRA_ACCOUNT_EMAIL`, `JIRA_ACCOUNT_ID`, `ZEPHYR_ACCESS_KEY`, `ZEPHYR_SECRET_KEY` and `ZEPHYR_ACCOUNT_ID` from the environment’s OPAL Key Vault. Local publication uses the same environment variables.

## Features

- Create or update Jira tickets from test results
- Create Zephyr executions
- Supports Cucumber and Cypress JSON reports

## Project Scripts (zephyr:\*)

- Zephyr scripts still use the JSON report paths listed below as their inputs. Their console output is also mirrored to `tmp/zephyr/*.log`, with each script overwriting its own log file on the next run. `/tmp` is gitignored.
- `zephyr:cypress:jira-create`: Create Jira tickets from the Cypress JSON report at `functional-output/zephyr/cypress-report-1.json`.
- `zephyr:cypress:jira-update`: Update Jira tickets using the Cypress JSON report at `functional-output/zephyr/cypress-report-1.json`.
- `zephyr:cypress:jira-execute`: Create a Zephyr execution from the Cypress JSON report at `functional-output/zephyr/cypress-report-1.json`.
- `zephyr:cucumber:functional:jira-create`: Create Jira tickets from the functional Cucumber JSON report at `functional-output/zephyr/cucumber-report.json`.
- `zephyr:cucumber:functional:jira-update`: Update Jira tickets using the functional Cucumber JSON report at `functional-output/zephyr/cucumber-report.json`.
- `zephyr:cucumber:functional:jira-execute`: Create a Zephyr execution from the functional Cucumber JSON report at `functional-output/zephyr/cucumber-report.json`.
- `zephyr:cucumber:smoke:jira-create`: Create Jira tickets from the smoke Cucumber JSON report at `smoke-output/zephyr/cucumber-report.json`.
- `zephyr:cucumber:smoke:jira-update`: Update Jira tickets using the smoke Cucumber JSON report at `smoke-output/zephyr/cucumber-report.json`.
- `zephyr:cucumber:smoke:jira-execute`: Create a Zephyr execution from the smoke Cucumber JSON report at `smoke-output/zephyr/cucumber-report.json`.
- `zephyr:test:component`: Reset outputs, run component tests, then create a Zephyr execution from the Cypress JSON report.
- `zephyr:test:functional`: Reset outputs, run functional tests, then create a Zephyr execution from the functional Cucumber JSON report.
- `zephyr:test:smoke`: Reset outputs, run smoke tests, then create a Zephyr execution from the smoke Cucumber JSON report.

## Test Metadata Maintenance

- `opal-cypress-find-tests-missing-epic`: Report executable Cypress tests that have no Jira epic metadata.
- `opal-cypress-resolve-placeholder-jira-epics`: Resolve placeholder epic values from `cypress/jira-epic-placeholders.json`. Add `--write` to update matching placeholders in test files.
- `opal-cypress-find-tests-with-multiple-epics`: Report executable Cypress tests that have more than one Jira epic reference.

### Supported Tags

The following tags can be used in your test scenarios to control ticket creation, linking, and metadata:

| Tag Prefix         | Example Value           | Description                                                        |
| ------------------ | ----------------------- | ------------------------------------------------------------------ |
| `@JIRA-KEY:`       | `@JIRA-KEY:PROJ-123`    | Associates the test with an existing Jira issue key.               |
| `@JIRA-KEY:PO-*`   | `@JIRA-KEY:PO-1234`     | Associates one executable test with one Zephyr PO test case key.   |
| `@JIRA-COMPONENT:` | `@JIRA-COMPONENT:API`   | Adds the specified Jira component to the ticket.                   |
| `@JIRA-LABEL:`     | `@JIRA-LABEL:smoke`     | Adds the specified label to the Jira ticket.                       |
| `@JIRA-EPIC:`      | `@JIRA-EPIC:PROJ-456`   | Links the ticket to the specified Jira Epic.                       |
| `@JIRA-NFR:`       | `@JIRA-NFR:PROJ-789`    | Links the ticket to a Non-Functional Requirement (NFR) Jira issue. |
| `@JIRA-LINK:`      | `@JIRA-LINK:PROJ-321`   | Creates a generic link to another Jira issue.                      |
| `@JIRA-STORY:`     | `@JIRA-STORY:PROJ-654`  | Links the ticket to a Jira Story.                                  |
| `@JIRA-DEFECT:`    | `@JIRA-DEFECT:PROJ-987` | Links the ticket to a Jira Defect.                                 |
| `@JIRA-IGNORE:`    | `@JIRA-IGNORE`          | Prevents ticket creation or update for this test.                  |

- Tags are case-sensitive and must be used exactly as shown.
- `yarn check:cypress:test-metadata` uses `@hmcts/opal-frontend-common-cypress` to report executable Cypress tests with missing epic metadata, multiple epic references, or unresolved placeholder epic values.
