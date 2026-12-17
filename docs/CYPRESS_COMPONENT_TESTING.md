# Cypress Component Testing

Use this guide when writing or updating Cypress component specs in `opal-rm-frontend`.

## Start from the required behaviour

- Read the ticket, its Acceptance Criteria, and any approved design or implementation plan before choosing scenarios.
- Inspect the current component, store, routing contracts, shared selectors, component support file, and nearest maintained specs.
- Treat plan code as illustrative unless an exact interface, string, route, or value is part of the approved contract. Reconcile examples with the current code before using them.
- Test observable component responsibilities at this layer. Keep pure store transitions and route-table configuration in focused Vitest specs, and keep multi-page journeys, permissions, and deployed integration in routed integration or E2E tests unless the component-test plan explicitly owns them.
- Do not invent production placeholders, permissions, APIs, feature flags, or business values to make a planned test compile.

## Structure and setup helpers

- Keep specs under `cypress/component/**`, grouped by feature area.
- Keep functional, keyboard, accessibility, and reflow tests for a component together in its owning `.cy.ts` spec.
  Use logical `describe(...)` groups within that file instead of a separate accessibility component spec.
  When consolidating existing specs, preserve suite/test names, per-test tags, assertions, and independent setup.
  Move each group to the component it exercises; confirmation coverage belongs with the confirmation component.
- Reuse the nearest maintained setup helper when it accurately represents the feature boundary.
- For a new feature area without a suitable helper, create one targeted helper under the feature's `setup/` folder rather than repeating `mount(...)` in specs.
- Mount the smallest real parent component that coordinates the behaviour under test. Use the real feature store when store interaction is part of the component contract.
  For a routed component mount, include only the production routes needed by that boundary. Keep full-shell mounts
  for scenarios that exercise cross-page navigation or shell behaviour, retaining the relevant guards and resolvers.
- Allow the helper to seed valid initial state when rehydration is in scope, and expose repeatedly asserted fixtures, stores, or spies through named Cypress aliases.
- Stub only boundaries that are intentionally outside the component test. A router spy is appropriate when asserting a navigation request; use a real router-outlet setup when route rendering, guards, resolvers, or destination rendering are the behaviour under test.
- Do not add a production destination placeholder merely to make a component test navigate.
- Keep scenario choices and assertions in the spec, and keep reusable data definitions under the feature's `mocks/**` or `constants/**` folder. Setup helpers own mounting, providers, representative document-shell setup, initial-state seeding, and reusable aliases.

The component webpack `TsconfigPathsPlugin` uses the repository root (`baseUrl: __dirname` in `cypress.config.ts`) with the component tsconfig so inherited application paths resolve consistently. Keep this root setting when changing the harness and verify the full component suite after a shared harness change.

Format only the files you changed with `corepack yarn exec prettier --write <paths>`; the repository-wide `corepack yarn prettier` command checks formatting without rewriting unrelated files.

## Spec style and naming

- Write component specs as readable executable scripts using `cy.get(...)`, shared selectors, and focused local assertion helpers.
- Do not introduce a POM, Action, or Flow layer solely for a component spec. Reuse an existing one only when it already fits and materially improves the test.
- Give every test an Acceptance-Criteria-led name in the form `AC1. should ...`.
- When one test proves more than one criterion, use a clear combined prefix such as `AC1, AC3. should ...`.
- Keep each test focused on one coherent behaviour. Group genuinely different behavioural branches with nested `describe(...)` blocks when that improves readability.
- Split scenarios that require different initial state or have independent failure modes. Do not combine several conditional branches, invalid submission, unsaved-change state, navigation guards, and Cancel confirmation into one large keyboard test.

Example:

```ts
it('AC3. should save the valid selection and request onward navigation', { tags: buildTags() }, () => {
  setupExampleComponent();

  cy.get(ExampleSelectors.option).check();
  cy.get(ExampleSelectors.continueButton).click();

  assertStoredSelection({ option: 'Example' });
  cy.get('@routerNavigate').should('have.been.calledWith', [nextPagePath], {});
});
```

## Jira tags

See [Extended test runs](EXTENDED_TEST_RUNS.md) for the shared `@extendedTest` policy.

`corepack yarn check:cypress:test-metadata` calls the published shared Jira validator directly. Its existing
scope is `cypress/component/createDraftCasefile` and `cypress/e2e/functional/opal/features`; it does not validate
the entire component, login or smoke suite. CNP runs this check before component and functional execution,
and nightly runs it before suite dispatch. Whole-suite validation with identity-bound exceptions for existing
unticketed shell/authentication cases is deferred until the shared validator supports that contract.

- Every `it(...)` must own its tag configuration. Do not rely only on tags attached to `describe(...)`.
- Define stable Story and Epic tags once and include them through a local `buildTags(...)` helper.
- Pass scenario-specific metadata, such as `@JIRA-TEST-KEY`, into `buildTags(...)` when the Jira test key exists. Do not invent a test key or placeholder.
- Preserve any established release or Jira-label tags required by the feature area.

```ts
const STORY_TAG = '@JIRA-STORY:PO-1234';
const EPIC_TAG = '@JIRA-EPIC:PO-1000';
const buildTags = (...tags: string[]): string[] => [...tags, STORY_TAG, EPIC_TAG];

it('AC1. should render the approved choices', { tags: buildTags('@JIRA-TEST-KEY:PO-5678') }, () => {
  // Test steps
});
```

## Selectors and hooks

- Use central selector modules under `cypress/shared/selectors/**` so component and future E2E coverage can share stable hooks.
- Prefer existing semantic application IDs or data attributes. If a stable hook is missing, add it to the Angular component first and then expose it through the relevant selector module.
- Prefer additive selector changes. Do not casually rename selectors shared by other specs.
- Avoid positional selectors, DOM-depth selectors, duplicated raw selector strings, and selectors coupled to incidental styling.
- Import controlled values and types from production constants so setup data does not drift. Assert exact user-facing copy when that copy is part of the Acceptance Criteria.

## Routing and store assertions

- Default-arrival tests must observe the state produced by the real component and route activation. A setup helper
  must not call sort, pagination, tab-selection, or similar handlers to establish the default being asserted.
  Apply such overrides only when the scenario explicitly supplies them. For example, an oldest-first arrival test
  should assert row order, sort indication, and initial page without first calling `changeSort(...)` or `changePage(...)`.
- Import route segments from the production routing constants under `src/app/**`; do not duplicate route fragments in Cypress-only constants.
- Compose an expected full path locally when the component contract is the complete URL. A small reusable path helper is appropriate when several scenarios use the same composition.
- Keep router creation or stubbing in the setup helper and navigation assertions in the spec.
- Before using a control shared by the outgoing and destination pages, wait for the destination route and a destination-specific heading.
- When text should change after navigation, use a retrying `.should` assertion. A `.then` snapshot is appropriate only after the required page state is established.
- When a test says that data is saved, assert the real store state rather than inferring success only from navigation.
- Assert relevant lifecycle effects when they are part of the behaviour, such as dirty-state clearing, saved-state flags, stale conditional values being removed, or valid state being rehydrated.
- Before expecting an unsaved-changes confirmation, establish dirty state explicitly and assert it through the real store or component state.
- Prefer mounting saved state and making one representative user change when testing dirty-state navigation. Do not depend on an invalid submission implicitly establishing the dirty-state precondition.

## Mocks and intercepts

- Keep all reusable scenario data beside the feature under `mocks/**`. This includes saved form or store state, expected submitted state, API responses, error responses, and problem-detail bodies, not only HTTP fixtures.
- Name feature-local mock files with the `*.mock.ts` suffix. Do not place large mock objects in specs or setup helpers.
- Keep repeated expected validation and error text under the feature's `constants/**` folder in a suitably named `*.constant.ts` file. Use named properties rather than repeated string literals or positional array indexes.
- Search the parent feature's `mocks/**` and `constants/**` folders before declaring data in a nested spec. Reuse shared feature copy such as error-summary headings and unsaved-change warnings rather than redeclaring it below the feature root.
- Keep reusable intercept wiring under `intercept/**` or `setup/**`.
- Keep intercept helpers focused on request wiring and canned responses. Put request-body, header, call-count, prohibited-request, and navigation assertions in the spec.
- A one-off intercept used by one scenario may remain in that spec when extracting it would hide the behaviour being asserted.
- Narrow negative network assertions to the prohibited endpoint and method. Do not use a catch-all intercept that also captures Cypress, reporting, asset, or unrelated application traffic.
- Reuse existing state, store, and API mocks where they represent the scenario accurately. Setup helpers should import the mocks, seed the requested state, and clone mutable values with `structuredClone(...)` so one test cannot contaminate another.
- Build API and problem-detail fixtures from an implemented contract, an agreed specification, or a maintained application precedent. Include only fields the real boundary supplies; do not invent example URLs, identifiers, permissions, or response properties because an API is unavailable.

## Efficient form setup

- Prefer mounting the component with representative form or store state already populated when the scenario is concerned with rendering, submission, clearing conditional data, network boundaries, accessibility, or reflow.
- Allow the feature setup helper to accept small, typed state overrides instead of populating a large form through the DOM in every scenario.
  If a child owns the form, seed its actual controls after it renders and fail clearly when the requested child is
  unavailable. Keep the transition under test as a real interaction: a seeded rejection reason can prepare a test
  that switches to Approve, but cannot replace typing coverage for the character counter or input validation.
- Do not populate large forms with repeated `.type()` commands when typing is not the behaviour under test. Do not apply `{ delay: 0 }` as the default workaround; seed the component through its setup helper instead.
- Retain `.type()` only when the scenario needs to prove text entry, input transformation, autocomplete behaviour, validation caused by typing, or a deliberate keyboard interaction.
- Use direct control interactions such as `.check()` and `.select()` only when that interaction or its resulting state is relevant to the scenario.
- Do not seed the same expected state on both sides of a save assertion if that would let the test pass without the submit handler. A submission test must make a relevant UI change or assert an observable submission result that distinguishes successful handling from the initial seed.

The routed Creditor and amendment tests seed setup-only Minor Creditor fields on the rendered child form using
[the typed seed helper](../cypress/component/createDraftCasefile/minorCreditor/setup/seed-minor-creditor-form.ts).
They still activate Save, inspect pending versus accepted records and complete the real route transitions. The
Organisation branch-clearing check similarly seeds the active non-UK controls before switching the bank radio;
the clearing transition remains a UI interaction. Missing child forms fail setup explicitly. Request-lifecycle,
frequency and reflow tests use existing review and Order Terms setup options. Default-arrival, typed casing,
validation, character limits, dirty tracking and native keyboard checks retain their independent interactions.

## Keyboard interaction and dynamic content

- Use `cy.press(Cypress.Keyboard.Keys.TAB)` to prove native focus movement and `cy.press(Cypress.Keyboard.Keys.SPACE)` to prove checkbox activation. Calling `.focus()` may establish the starting point, but must not replace the keyboard movement being asserted.
- Do not use `.click()` as a substitute when the scenario claims to prove keyboard activation.
- Angular conditional content can be inserted after the key command completes. After revealing a conditional control, wait for the first new control to be visible, assert that the originating control still has focus, then press Tab and assert that focus moves to the revealed control.
- Use element-bound `.type('{enter}')` when a focused button must be activated with Enter and a global `cy.press(ENTER)` does not invoke the button action reliably. This is keyboard activation, not bulk form population.
- For a focused link, prefer `cy.press(Cypress.Keyboard.Keys.ENTER)` and assert the resulting navigation, confirmation, or emitted behaviour.
- Keep keyboard scenarios focused. Prefer separate tests for conditional focus movement, Return or submission behaviour, and Cancel with unsaved changes when those paths need different setup or assertions.

Example for dynamically revealed content:

```ts
cy.get(ExampleSelectors.revealCheckbox).focus();
cy.press(Cypress.Keyboard.Keys.SPACE);
cy.get(ExampleSelectors.revealedInput).should('be.visible');
cy.get(ExampleSelectors.revealCheckbox).should('be.focused');
cy.press(Cypress.Keyboard.Keys.TAB);
cy.get(ExampleSelectors.revealedInput).should('be.focused');
```

## Scenario coverage

Choose applicable scenarios from the approved behaviour rather than applying this list mechanically:

- initial rendering, exact controlled choices, and absence of unintended defaults;
- conditional controls appearing, becoming required, and leaving the keyboard sequence when inapplicable;
- materially different valid branches, including removal of stale conditional data;
- exact inline and summary errors, error-summary focus, and links focusing the associated field;
- rendered behaviour plus store and boundary effects, including rehydration, navigation, and absence of a prohibited request;
- Cancel or secondary navigation when owned by the component;
- keyboard focus order using keyboard events rather than only calling `.focus()` on each control;
- representative Axe scans in valid and validation-error states when accessibility evidence is in scope; and
- viewport or reflow checks at the exact approved boundaries.

A 320 CSS-pixel viewport used as evidence for 400% zoom/reflow must not be reported as general mobile support. Axe and viewport checks are partial evidence; they do not prove complete WCAG 2.2 AA or responsive compliance.

### Grouping validation efficiently

Group fields when they share the same initial state, active branch and submission outcome.
Submit once and assert every expected summary and inline error, its field association,
focus behaviour and relevant saved-state/network effects. Keep different invalid input
classes and mutually exclusive conditional branches separate. A loop creating multiple
tests still performs multiple mounts.

Seed incidental form setup through existing typed feature helpers and cloned synthetic
fixtures. Keep real input and keyboard interactions when they are the behaviour under test.
Every removed test must have an assertion-level mapping to retained coverage; fewer tests
alone is not evidence of improvement. Measure representative before/after spec runs with
the same browser, source conditions, retries and workers, and retain complete raw results.

See the [Managing Payments validation pilot](../cypress/component/createDraftCasefile/payments/ManagingPayments.cy.ts)
and [Order Details validation pilot](../cypress/component/createDraftCasefile/orderDetails/order-details.cy.ts).

## Running and verifying tests

Use Yarn 4 through Corepack and the versions declared by the repository.

Jenkins runs `corepack yarn test:component` serially. It compiles the selected component specs
together at startup, reusing their shared Angular modules. Cypress opens a fresh tab for
each spec. Interactive component testing keeps on-demand compilation.

For a local three-worker comparison, run `corepack yarn test:component:ci`. The parent
checks worker exits, per-spec results, JUnit, Mochawesome, HTML and Zephyr reports, and
per-spec scheduling weights. Before starting, it clears previous component reports and
component Zephyr output. RM draft-casefile cleanup receipts, account evidence, functional
reports and smoke reports survive the benchmark. Use the same browser, filters, retries
and starting weights when comparing with the serial run.

Component Webpack uses named module IDs to keep references stable as Cypress recompiles changing spec graphs.
Caching remains enabled; preserve the configured isolation and retry policy when comparing runs.
The component path resolver uses the repository root for inherited TypeScript aliases, including fresh-cache runs.

Run a single component spec directly with the Cypress executable:

```bash
corepack yarn exec cypress run --browser chrome --component --spec 'cypress/component/<feature>/<spec>.cy.ts'
```

Run the Cypress TypeScript lint and the full or parallel component suite as required by the scope:

```bash
corepack yarn lint:cypress
corepack yarn test:component
corepack yarn test:component:parallel
```

Run the repository's current Jira metadata policy for new or changed component tests. Run broader component and unit coverage when shared support, setup helpers, selectors, stores, or application behaviour changed.

Before handoff:

- confirm default-arrival tests do not have their expected state imposed by the setup helper;
- after moving or consolidating specs, compare full suite/test names and metadata before and after, and execute all
  affected owners; map any intentional removal to retained assertions as described above;
- inspect each changed spec for reusable inline objects, repeated validation or warning text, broad request matchers, and mutable fixtures that are seeded without cloning;
- inspect every `.type()` call and be able to name the input, transformation, validation, or keyboard behaviour it proves; replace setup-only typing with seeded state;
- search explicitly for `{ delay: 0 }` and remove it unless timing itself is the documented behaviour under test;
- confirm nested feature specs reuse applicable parent `mocks/**` and `constants/**` definitions;
- confirm every test owns its Jira tags and every selector uses an existing shared selector unless the selector is deliberately querying a generic semantic contract;
- map each applicable Acceptance Criterion to its test evidence;
- report the exact commands and results;
- distinguish component evidence from unit, E2E, manual, and external verification;
- report warnings, blocked dependencies, and checks not run; and
- apply `docs/FRONTEND_DEFINITION_OF_DONE.md` without claiming human review, QA, CI, deployment, or WCAG completion unless verified.

Use [test-maintenance evidence](CONTRIBUTING.md#test-maintenance-evidence) when changing shared helpers, moving
coverage, or reporting runtime improvements. A passing serial rerun does not establish that a parallel failure is fixed.

## Pipeline report retention

CNP establishes a new report attempt **before** the metadata and reporting gates for component, dev functional
and staging functional hooks. `node scripts/test-report-artifacts.cjs prepare` removes only the known generated
`functional-output/{component,prod,screenshots,zephyr}` and `smoke-output/{prod,screenshots,zephyr}` directories.
It also removes the generated compatibility aliases `cypress/reports/smokeXmlReport.html` and
`cypress/reports/functionalXmlReport.html`. Account evidence, root creation/cleanup ledgers, unknown data,
weights and compiler inputs are preserved. Earlier stage reports are archived before the next reset.
A component preparation, gate or Cypress failure marks both the Jenkins stage and the build as failed.
A completed preparation lets the finalizer publish available evidence. User aborts and timeouts propagate.
Skipping component tests runs no gates and leaves output untouched. A failed preparation prevents its
finalizer from snapshotting, archiving or publishing reports; a failed gate cannot publish an earlier attempt.
The staging gates share the existing queue-readiness callback because Infrastructure registers only one
`before` callback per stage. Gates run before the queue wait; the full-functional staging hook retains its
existing readiness-only behavior.

Component HTML, when generated by the shared runner, is at
`functional-output/component/${browserToRun}/html/component-report.html`. The nightly component finalizer
copies recognized final Zephyr JSON into `functional-output/component/${browserToRun}/zephyr/` and archives
`functional-output/component/${browserToRun}/**` before a later suite can reset it. CNP archives
`functional-output/**` in its component finalizer. Snapshots retain files supplied by the runner; they do not
repair missing or incomplete merged results.

Before HTML publication, the RM artifact helper preserves real HTML and creates an explicitly incomplete
fallback only when raw JSON, NDJSON or XML exists, including component `junit/*.xml`. Raw results are archived
first. A fallback failure marks the build failed and still attempts publication. An absent suite receives no
fabricated report. The fallback is an explanation, not a merged test report or evidence of a passing run.

`corepack yarn test:reporting` verifies this RM filesystem packaging only. The portable
`scripts/cnp-gate-freshness.test.groovy` additionally executes actual CNP hooks against temporary seeded files:

```bash
java -cp "$GROOVY_JAR" groovy.ui.GroovyMain scripts/cnp-gate-freshness.test.groovy
```

Supply a Groovy 4 jar on that classpath. The harness requires no Jenkins/browser installation and does not
establish Jenkins CPS or shared-library execution.

The opt-in `test:component:ci` benchmark validates the reports produced by its workers and
preserves partial evidence on failure. The existing `test:component:parallel` command uses
the shared runner’s reporting behaviour. Jenkins uses the serial command and the pipeline
retention steps above.

Generating JSON is separate from uploading it to Jira/Zephyr. The existing explicit-or-Friday nightly upload
selection is unchanged; no additional uploads are enabled. See the
[E2E report contract](CYPRESS_E2E_TESTING.md#pipeline-report-retention) for other stage destinations.

## Real product defects

- If a component test exposes a real product defect, do not change application behaviour merely to force the test to pass.
- Record the failing scenario and evidence, then fix the product only when that change is within the requested ticket scope.
- Do not report the work as agent-complete while a required test is skipped, pending, or failing.
