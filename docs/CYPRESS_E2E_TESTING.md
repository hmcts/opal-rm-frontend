# Cypress E2E Testing

Use this guide when writing or updating Cypress E2E tests and Cucumber feature files in opal-rm-frontend.

For Draft Casefile concurrency, response-loss recovery and lifecycle support requirements, see the
[PO-10626 suite guide](../cypress/e2e/functional/opal/features/checkAndValidateCase/README.md).

## Shared test actors

Reuse the existing provisioned users through [getTestActor](../cypress/support/test-actors.ts). Actor names describe
roles, not Jira tickets. Do not introduce ticket-specific actor environment variables or repeat account selection
in individual fixtures. Shared login still accepts a username, as in Fines; selecting an actor never creates an
account or grants permissions.

| Role                | Existing default                      | Required live access                                                                                                                  |
| ------------------- | ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `inputter`          | `opal-test@dev.platform.hmcts.net`    | ACTIVE Maintenance BU44 permission21                                                                                                  |
| `checker`           | `opal-test-10@dev.platform.hmcts.net` | ACTIVE Maintenance BU44 permission22; distinct BU identity from the inputter; permission21 also required for ownership-transfer cases |
| `deniedUser`        | `opal-test-4@dev.platform.hmcts.net`  | ACTIVE Maintenance membership, without the permission being tested                                                                    |
| `secondInputter`    | None                                  | Explicit existing permission21 actor, distinct from creator and checker                                                               |
| `foreignBuInputter` | None                                  | Explicit existing permission21 actor in another Maintenance BU, without owning-BU permission21                                        |

The standard live selection uses the existing defaults and needs no actor configuration. Only when an environment
uses different provisioned users, configure the optional single `RM_TEST_ACTORS` object with the relevant role names;
omitted defaulted roles retain their defaults. For example, a controlled spec can select its synthetic actors with
`Cypress.env('RM_TEST_ACTORS', { inputter: 'synthetic-inputter', checker: 'synthetic-checker' })` and must restore the
whole object afterward. This object contains usernames only, never passwords, tokens or user-state snapshots.
Blank or invalid selections fail before authentication. Ticket-prefixed actor overrides are no longer read.

Secondary and foreign-BU actors remain optional for retained helpers/controlled coverage; their retired live cases
are not re-enabled by this convention. Keep all actual permission, distinct-identity and cleanup-owner checks.
Do not substitute another role or invent a username when an independent actor is unavailable, and do not present
controlled user-state responses as live authorisation evidence.

## Shared request timeout

The JSON request digest wrapper follows Fines: its callback uses the explicit request timeout, or Cypress's
configured response timeout. This preserves the HTTP request's time budget instead of applying the shorter DOM
command timeout while awaiting the response. HTTP errors still fail; no automatic retry is added.

### Checker queue and review entry

When opening Review cases or switching tabs, `CheckerDashboardWindowActions` waits for the selected list and
the outstanding badge counts before checking the route. To review and Deleted need both counts. Rejected
and Failed supply their own count through the list and need only the other count. Selecting the current tab
does not trigger a new read. The tabs component can still be loading after the responses arrive, so
`waitForCheckerTab` uses Cypress's configured `pageLoadTimeout` for the exact queue pathname. Keep the fragment,
empty query string, active tab, rows or empty message, and keyboard focus assertions.

After saved-data reads finish, Angular can still be loading the lazy review component. Use
`waitForCheckerReviewEntry` for the exact owned review URL and visible review heading. Its route assertion uses
Cypress's configured `pageLoadTimeout`, matching the page-transition budget. Retain the preceding saved-record and
reference-response assertions. The routed dashboard regression holds the real view loader after resolution and
also checks that invalid references cancel entry and preserve the queue error.

### Cached saved-detail evidence

The maintained [draft evidence helper](../cypress/e2e/functional/opal/actions/checkAndValidateCase/draft-casefile-evidence.actions.ts)
decodes an actual browser HTTP 200's complete body and strong ETag. A browser HTTP 304 is accepted only with the
matching strong ETag from the expected saved snapshot, followed by a mandatory independent authenticated HTTP 200
read and complete saved-state equality. HTTP 200 browser responses themselves supply the complete decoded state
comparison. Keep rendered state, record identity, focus, native keyboard and no-write
assertions alongside that network proof. Never mutate conditional headers, stub live saved responses or disable
caching to obtain a pass. The [fixture support](../cypress/component/checkAndValidateCase/api-fixture-support.cy.ts),
[deletion support](../cypress/component/checkAndValidateCase/checker-deletion-journey-support.cy.ts) and
[amendment support](../cypress/component/checkAndValidateCase/rejected-casefile-journey-support.cy.ts) verify these
controlled contracts separately from live browser outcomes. The nine deletion and ten live rejected-amendment
examples remain independent.

### Reference data on return visits

The [Maintenance reference data policy](../README.md#maintenance-reference-data) applies within one signed-in
application. A full visit starts a new cache, as does a change of active user. Keep the request checks on
first entry, every Order Details entry, Results Retry and all four active reference reads before each amendment
submission. Historical Applications have a separate key from active Applications.

When adding a second MAT term to the same case, wait for the MAT option and the input controls. Check them
against the title and parameters captured on the first visit. Expect one Results list GET and one MAT detail
GET across the two visits.

On the inputter's return to the resubmitted case, observe requests before opening the row. Wait for the saved
draft and the rendered case, then check that historical Applications and the previously read Result IDs made
no further GETs. Check HTTP 200 for any other reference reads. An empty Major Creditor list can cause another
GET. Keep the cold reference waits for the checker and the stale winner after a full visit. Reusing reference
data never replaces the saved draft and strong ETag checks above, including independent proof after HTTP 304.

## Shared accessibility exemption

The shared E2E accessibility helper omits only Axe's `aria-allowed-attr` rule, matching the existing Fines
GOV.UK exemption approved for RM. All other Axe rules still fail the test. This is a testing-policy exemption;
it does not establish that every omitted ARIA attribute is correct. Component tests calling `cy.checkA11y()`
directly keep their existing configuration. Do not add further exemptions without an explicit decision.

## Draft Casefile concurrency and recovery QA (PO-10626)

Use the PO-10611 frontend foundation with current master dependencies (`8cf1f9e6`, common UI `0.0.116`). Build this checkout with independent
dependencies from its inherited immutable lockfile, run an isolated local port such as `TEST_URL=http://localhost:5100`,
and verify the frontend process directory. Ambiguous and definite-failure cases still require retained context.
Conflict cases exercise the actual shared concurrency page, Cases navigation, actor dashboard, saved-status tab and
owned row before a fresh GET and complete rendered winner check. The scoped response-loss fault rejects Fetch
delivery after an independently observed real HTTP 200; it does not model every socket failure.

The [suite guide](../cypress/e2e/functional/opal/features/checkAndValidateCase/README.md) records the exact discovery,
live and support commands. Its inventory retains **12 examples (7 functional + 5 accessibility)**; the current
executable selection is **11 (6 functional + 5 accessibility)**. The retained AC1 approval row alone carries
`@skip @PO10626RequiresPublishedCleanup`. An 11-example pass does not complete AC1 or PO-10626. The default runner
excludes `@skip`; inventory-only discovery uses `omitFiltered=false` to expose the row as pending. The installed
preprocessor skips `@skip` regardless of tag selection; its default `omitFiltered=true` hides that row. Expect 12
inventoried cases: 11 dry-run passes and one pending approval. Parsed Gherkin also retains all 12 names/rows/tags.
Both tag environment variables and the lowercase
`--env tags=...` override must agree so inherited selection cannot hide cases.

The lost-response resubmission functional/accessibility pair was removed following frontend developer feedback
on 29 October 2026. Back currently re-enters the REJECTED-only amendment route after the case becomes RESUBMITTED;
changing that navigation is outside the agreed scope. The original committed-PUT response-loss recovery Acceptance
Criterion therefore has no automated evidence in this pack. Definite-failure retry and stale-conflict resubmission
coverage remain; see the suite guide's agreed recovery coverage for the removed assertions.

Each example uses normal API creation with live environment-valid reference data and existing ACTIVE Maintenance
users: inputter permission 21 and a distinct checker permission 22 in BU 44. Setup does not create users, alter
permissions or provide backend-owned fields. The case-creation UI regression instructions below remain required.
Enable the create-casefile release and Maintenance testing support separately. Verify the actual compatible
`codex/PO-10626-publication-support` build (reviewed at `215b577`) and its DB/BE dependencies, persisted
review/deletion/amendment routes and owner/marker cleanup. These dependencies can run locally before merging to
master. This support contract has no observation migration, publication-evidence route or evidence-response schema.

Normal authenticated GET/re-entry proves original ID, opaque ETag, lifecycle, complete saved aggregate/snapshot and
one corresponding timeline event with the prior history retained. Browser application/wire request counts prove
no automatic replay through completed recovery and accessibility checks; explicit retry requires two deliberate
activations. The final `the completed recovery has not replayed the case change` step repeats the count checks.
No owner-session switch for a publication journal remains. Mutation receipts contain only owned ID/marker,
journey/fault, counts and opaque versions in `functional-output/po10626/`; never persist participant names, cookies,
request bodies or snapshots there.

Producer invocation, broker acceptance/redelivery and a published graph need their separately labelled backend
and opt-in dedicated-broker evidence. Normal GET/timeline and browser counts cannot establish producer send counts.
The original AC1 no-duplicate-publication requirement remains unmet until the acceptance owner confirms the
proposed allocation in the [suite guide](../cypress/e2e/functional/opal/features/checkAndValidateCase/README.md#recovery-evidence-and-publication-boundaries)
or separately scoped broker-observation capability is delivered. This cutover does not waive that requirement.

The existing single cleanup hook persists each receipt, restores its recorded latest submitter and sends the
ID-scoped DELETE with the exact marker; only 204 clears it. Non-204/transport failure retains the receipt and fails
the run. No body, If-Match, cleanup GET or `ignore_missing` query is used. The updated backend supports eligible
unlinked lifecycle states, approved pending drafts and exclusive published graphs. Verify actual graph read/delete
capability and the latest-submitter/BU permission rules. Published cleanup's concurrent-writer risk is accepted by
the backend operating contract; additional table-wide locks are not prerequisites. DELETE does not establish
broker settlement. Complete saved-state assertions before cleanup. Required-cleanup fixtures do not use the existing
localhost-only `PO10626_DEFER_CLEANUP` capability.

Approval retains `@skip @PO10626RequiresPublishedCleanup` until the actual deployed consumer/cleanup contract and a
full owned approval/recovery/cleanup run are verified, with publication evidence allocated separately as above.
The consumer and pending/published cleanup are delivered on the support branch; their source delivery alone does
not satisfy this verification gate. `PUBLISHING_FAILED` cleanup eligibility does not authorise forcing that state.
Preserve failed receipts and raw outputs before runner resets. Controlled support checks and discovery establish
helper behaviour and selection/bindings respectively; live acceptance remains separate. All existing recovery,
Axe and native keyboard checks remain, with only the shared `aria-allowed-attr` exemption.

Full inventory discovery (no browser actions or approval fixture creation):

```bash
TEST_URL=http://localhost:5100 \
TAGS='@R1CRmCreateCaseFiles and @JIRA-STORY:PO-10626' \
CYPRESS_TAGS='@R1CRmCreateCaseFiles and @JIRA-STORY:PO-10626' \
corepack yarn test:functional:leaf --browser=chrome \
  --spec 'cypress/e2e/functional/opal/features/checkAndValidateCase/DraftCasefileConcurrency.feature,cypress/e2e/functional/opal/features/checkAndValidateCase/DraftCasefileConcurrencyAccessibility.feature' \
  --env 'dryRun=true,omitFiltered=false,tags=@R1CRmCreateCaseFiles and @JIRA-STORY:PO-10626'
```

## Required References

Read this guide's Feature Layout and Tags, Accessibility Coverage, Step Definitions, Actions, Flows, and Selectors,
and execution sections together with [AGENTS.md](../AGENTS.md), [REPO_GUIDELINES.md](REPO_GUIDELINES.md),
[SONAR.md](SONAR.md), and [CONTRIBUTING.md](CONTRIBUTING.md). Apply the installed
`opal-frontend-e2e-tests` skill and its references when available; repository-contained rules remain authoritative.

## Feature Layout and Tags

See [Cypress release selection](CYPRESS_RELEASE_SELECTION.md) for release folders, tags, and run commands, and
[Extended test runs](EXTENDED_TEST_RUNS.md) for the shared `@extendedTest` policy.

- Preferred home is `cypress/e2e/functional/opal`.
- Feature files live under capability folders (for example, `features/manualAccountCreation/**`, `features/fineAccountEnquiry/**`).
- Tag scenarios with `@functional`, `@smoke`, and Jira IDs so suites can target subsets.
- Keep legacy suites in `cypress/e2e/Old_functional_E2E_Tests`; new scenarios should follow the `opal` layout.

## Accessibility Coverage

- Accessibility specs live alongside features and should navigate to each page, inject `axe-core`, run scans, and assert no violations.
- When a new page or view is added to a feature, add or update its accessibility spec.

## Step Definitions

- Step definitions in `cypress/support/step_definitions/**` must be thin shims.
- Each Given, When, Then should delegate to a single Action or Flow method.
- Shared DB or setup logic belongs in `databaseSteps` or `support/utils`, not in steps.

## Actions, Flows, and Selectors

- Actions in `cypress/e2e/functional/opal/actions/**` wrap interactions, API stubs, and navigation using selectors from `cypress/shared/selectors/**`.
- Make the business outcome visible through an explicit `Then` step delegating to an expectation method. An action
  may wait for navigation or readiness, but should not be the only place that proves the scenario's outcome.
  When separating an existing action from its assertions, preserve the assertions and migrate every functional and
  accessibility caller. A page heading alone must not replace record identity, mode, permission, or no-write checks.
- Flows in `cypress/e2e/functional/opal/flows/**` compose actions into business journeys exposed to steps. Component
  specs retain the direct script/helper style described in [CYPRESS_COMPONENT_TESTING.md](CYPRESS_COMPONENT_TESTING.md).
- Selectors are centralized. Add hooks in Angular templates and document them in `cypress/shared/selectors/**`. Avoid positional CSS.

### Shared fixtures and request setup

- Put reusable response builders and scenario data under the capability's `mocks/**`, and shared request wiring under
  `setup/**` or `intercept/**`. Actions should import these directly rather than importing another feature's Action
  module solely to reuse its fixtures or stubs. Do not introduce barrel exports.
- Extract only genuinely shared contracts. Preserve endpoint/method matching, query handling, aliases, and response
  semantics; leave scenario-specific selected-record behaviour with its owner. Keep business assertions in explicit
  expectation methods and mutable scenario data independent.
- Controlled reference responses prove frontend behaviour against those contracts. They do not establish deployed
  provider behaviour, live authentication, or permissions. Preserve the scenario's existing live/controlled boundary.

## Reusing feature-file steps

Apply this sequence when adding or modifying steps; existing unrelated features do not need a rewrite.
Component specs retain their direct script/helper style.

1. Search the step catalogue/source, Flows and Actions for the process and its synonyms. Start with the shared
   [authentication](../cypress/support/step_definitions/auth.steps.ts),
   [accessibility](../cypress/support/step_definitions/accessibility/accessibility.steps.ts) and
   [common assertions](../cypress/support/step_definitions/common.steps.ts).
2. Reuse an existing phrase when its preconditions, interaction and observable outcome match. Common heading, text
   and URL phrases already accept business values; do not add a feature-specific equivalent. Preserve business
   assertions that also check retained data, permissions, store state or API requests.
3. Parameterise varying business values with constrained expressions or validated DataTables. Reject unknown choices
   and columns rather than silently ignoring them. Keep scenario-specific input visible when it matters to the AC.
4. Share an existing Action/Flow when similar steps have different business intent. Add a phrase only for a different
   responsibility or outcome. Keep reuse local to the capability until multiple maintained capabilities need it.
5. Keep one delegate per binding. Flows own business orchestration and table interpretation; Actions own UI, network
   and confirmation details. Keep selectors out of Gherkin and do not infer page context from an available element.
   When changing a shared common assertion, move its existing body unchanged into a CommonActions method, retaining
   its logging, match strictness, selector and timeout; leave untouched assertions alone.
6. Before removing a binding, migrate every caller and check for undefined or ambiguous matches across the loaded
   registry. Cucumber matches text across Given/When/Then, so changing a keyword does not prevent ambiguity. Preserve
   scenario names, tags, Examples rows, Zephyr identity and independent setup.
7. Run browser journeys for every affected caller group and compare expanded scenario names, counts and tags before
   and after. Keep live and controlled data sources and keyboard interactions intact. Fewer bindings do not mean
   fewer tests or faster execution. Discovery/dry runs prove selection and binding only.

The [Minor Creditor bindings](../cypress/support/step_definitions/createDraftCasefile/minor-creditor.steps.ts) use
`/^I cancel minor creditor details and (accept|decline) the warning$/` for both existing feature phrases. The single
binding delegates to `MinorCreditorFlow.cancelDetailsWithDecision(decision)`, which rejects unsupported choices and
calls `cancelDetails(decision === 'accept')`. Retain the warning-text and downstream route/data-retention assertions.
Clean Cancel without edits and native `beforeunload` suppression have different contracts and remain separate.

`I cancel minor creditor removal` is the canonical wording for the former equivalent return/cancel bindings. Every
functional and accessibility caller uses that phrase; an alias is needed only for an identified external consumer.
The live reviewed-creditor removal journey remains distinct because it uses keyboard activation, checks heading
focus and observes live data. Do not replace it with the controlled mouse-click journey.

For changes to these bindings, run the Minor Creditor functional/accessibility pair before and after, then run
create-casefile/release-on, release-off and smoke discovery to check the shared registry. Run actual affected journeys
against their existing configured prerequisites; do not replace unavailable live data with mocks. Also run
`corepack yarn lint:cypress`, `corepack yarn exec tsc --project e2e.tsconfig.json --noEmit`,
`corepack yarn check:cypress:test-metadata` and `corepack yarn find:duplicate:scenarios`. Search for removed phrases
across all `cypress` callers. The duplicate-scenario scan supplements discovery and does not prove expression
unambiguity. If shared authentication, accessibility or common bindings change, inventory and execute every affected
functional, accessibility and smoke caller group. Preserve raw evidence before a runner resets its outputs.

### Keeping regression growth proportionate

Use component tests for exhaustive form-state rendering and validation, and retain E2E
coverage for complete journeys and meaningful integration boundaries. Before removing an
apparently duplicated scenario, map its assertions, data source, tags and external identity
to retained coverage. Mocked responses and live-service evidence are different contracts.

Reuse existing Steps, Flows and Actions, while giving each scenario independent mutable
state. Use focused spec/Story selections for development feedback without reducing required
full regressions. Report expanded examples, failures, retries, missing cases and wall time;
a successful runner exit alone does not prove a complete passing suite.

Apply [test-maintenance evidence](CONTRIBUTING.md#test-maintenance-evidence) to shared fixture/step changes and runtime
claims, including failed or incomplete parallel attempts and the final executed selection.

#### Consolidating repeated journey setup

A short related recovery/cancellation sequence may share setup when every intermediate outcome stays explicit.
Each retained scenario owns independent mutable state. Preserve error links/focus, retained data, stable record
identities, confirmation messages, no-write observations and native keyboard activation. Keep live-service and
controlled contracts separate, and retain Axe checks for meaningful states.

Record exact old-to-retained names, tags, external identities and assertion mappings for intentional consolidation.
Unknown Jira/Zephyr Test identities remain explicitly unverified; Story tags do not establish external Test IDs.
Component tests retain independent fresh-state and exhaustive validation coverage. For example,
[Creditor](../cypress/component/createDraftCasefile/creditor/creditor.cy.ts),
[Minor Creditor](../cypress/component/createDraftCasefile/minorCreditor/minor-creditor.cy.ts),
[Order Term input](../cypress/component/createDraftCasefile/orderTermsInput/order-terms-input.cy.ts) and
[Managing Payments](../cypress/component/createDraftCasefile/payments/ManagingPayments.cy.ts) keep their own setup.
Payment coverage retains four fresh interest/indexation combinations; the combined court-to-direct journey keeps
fresh direct selection in accessibility and independent court/direct component saves. If ticket AC requires separate
fresh functional execution, retain that separate example.

The following consolidation identities all retain `@R1CRmCreateCaseFiles`, `@functional`,
`@JIRA-LABEL:create-draft-casefile` and `@JIRA-EPIC:PO-6506`. The Story column lists retained scenario Story tags;
none of these examples has an external Test-ID tag. Preserve the intermediate assertions named below.

| Original names                                                                                                                                       | Retained name                                                                           | Story tags                  | Retained assertion boundary                                                                                       |
| ---------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- | --------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| Require a creditor choice; Require a Major creditor selection; Accept an active Major creditor by ID                                                 | Recover from missing creditor choices and retain a Major creditor by ID                 | PO-9808                     | Controlled lookup; both linked error/focus states, then exact Major ID and no draft write                         |
| Decline cancellation with a local edit; Accept cancellation with a local edit                                                                        | Retain the creditor edit on declined cancellation and discard it on acceptance          | PO-9808                     | Same controlled dirty edit; both warning decisions, retained Applicant, then Summary/no write                     |
| Keep entered values after declining Cancel; Discard unsaved creditor details after accepting Cancel                                                  | Retain unsaved creditor details on declined cancellation and discard them on acceptance | PO-9809                     | Same controlled unsaved name; retained details, then absent new Minor/no write                                    |
| Accept maintenance and continue without a backend draft; Required amount keeps the user on the input page                                            | Correct a required maintenance amount and continue without a backend draft              | PO-9807                     | Controlled MAT; required error/link/focus, then 12.30, Creditor destination/no write                              |
| Changing one Order Term preserves its sibling; Confirming Order Term removal preserves its sibling; Abandoning Order Term removal retains both terms | Preserve sibling Order Terms through abandoned removal amendment and confirmed removal  | PO-10278                    | Live MAT; stable IDs/10–20 after abandonment, 10–25 after amendment, retained first term/removal success/no write |
| A completed draft remains available after returning from cancellation; Confirming cancellation starts a genuinely fresh browser journey              | Retain a completed draft on return and start fresh after confirmed cancellation         | PO-9818, PO-10284, PO-10605 | Controlled complete draft; retained review, then discard/reset/history/no mutation                                |
| Retain court payments without changing interest and indexation; Retain direct payments without changing interest and indexation                      | Retain court payments then direct payments without changing interest and indexation     | PO-10281                    | Live setup; each arrangement save/reopen, retained Yes/CPI and Provided tasks/no write                            |

Historical functional expanded examples after the earlier consolidation were Creditor 10 (previously 13), Minor Creditor 11 (12), Order Terms Input 1 (2),
Order Terms Summary 4 (6), cancellation 3 (4) and Payments 5 (6). All seventeen capability accessibility examples
remained unchanged: 60 examples became 51 through nine fewer repeated setups, not nine fewer AC outcomes. The inherited
Minor Creditor removal allocation is separate from this reduction; its controlled abandonment/confirmation sequence
retains both outcomes and does not reduce the six live PO-10280 outcomes.

The additional creditor/Order Terms consolidation retains these identities and boundaries; external Jira/Zephyr
Test mappings remain unverified, and Story tags do not establish Test IDs.

| Original names                                                                                              | Retained name                                                         | Story tags       | Retained assertion boundary                                                                                                                                                                                                 |
| ----------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- | ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Save an international creditor without BIC or IBAN; Accept a reviewed creditor                              | Save and accept an international creditor without BIC or IBAN         | PO-9809, PO-9810 | Non-UK Organisation input with BIC/IBAN blank; Minor Creditor Summary route/no draft write, then acceptance route/no draft write; no creditor payload-equality assertion                                                    |
| Cancel pending minor creditor details without creating a creditor; Accept the applicant as creditor locally | Cancel pending Minor Creditor details and continue with the Applicant | PO-9808          | Clean cancel rejects confirmation; Creditor route/visible fieldset, enabled unchecked Applicant/Major/Add-new, absent Minor option/no write; then Applicant Continue to Summary/no write, without a saved-payload assertion |
| Return from removal without removing an order; Amend one of two maintenance orders                          | Return from removal and then amend only the second maintenance order  | PO-9811          | After abandoned removal: stable £10/£20 cards and exactly two terms; amendment input initially 20.00 and Applicant selected; afterward stable £10/£25 cards and exactly two terms/no draft write                            |

Applicant acceptance now follows clean cancellation. Fresh acceptance remains independently covered by the unchanged
Creditor component test `AC1, AC4. should accept Applicant locally without persistence` and the live PO-10279
`Retain the applicant for a Order Term` scenario.

Amendment now follows abandoned removal. The unchanged routed amendment component test
`changes the second repeated Result while the first accepted term remains unchanged` retains fresh amendment
coverage. The live PO-10278 journey and shared-minor amendment cancellation scenario are unchanged.

Current functional expanded examples are Creditor 9, Minor Creditor 10, Order Terms Input 1, Order Terms Summary 3,
cancellation 3 and Payments 5: functional 31, accessibility 17 and capability 48. These counts do not establish a
runtime improvement; the historical 60-to-51 benchmark below measures the earlier selection only.

The installed runner caches authentication across specs and runs functional tests with three workers. Its ignored
timing weights are generated locally; targeted runs can overwrite them. Preserve complete successful local snapshots
before narrow runs and compare scheduling on the same code, selection and environment. Generated weights alone do
not prove CI speed gains.

Measure three comparable repetitions after warm-up; retain individual wall times, medians, expanded selections,
failures, retries, workers and versions. A local capability comparison measured 497.07/496.77/495.12 seconds before
and 425.31/422.75/433.61 seconds after consolidation: medians 496.77 and 425.31 seconds, an observed 71.46 seconds
(14.38%) reduction for the 60-to-51-example capability selection. The final third sample includes one configured
cancellation accessibility retry; these are not three clean samples or strict causal proof. The normal final full
three-worker regression passed 334 examples across 45 specs in 480.99 seconds with zero retries. Historical backend
503 failures prevented a valid full-suite baseline median, so no full-suite or scheduling speed improvement, or
provider repair, is established. Fewer scenarios alone prove neither faster execution nor preserved acceptance coverage.

A separate 6 November additional-consolidation comparison used the capability selection in the same twelve ordered
specs, one worker, Chrome 157.0.8103.39, Cypress 15.21.1, Node 24.22.2 and Yarn 4.18.1, with the existing
run-mode retry limit of one. Baseline 302.55/301.62/297.54s and final 282.58/286.00/283.25s give medians
301.62 and 283.25s: an observed 18.37s (6.09%) lower duration for the intentionally changed 51-to-48-example
workload. Baseline warm-up 303.32s and final warm-up 285.76s are excluded. Every baseline/final measured run
passed its complete selection without retries, failures, skips or pending examples. The frontend used this
checkout's Angular SSR development watcher on local port 5000; the backend compiled revision was not independently
verified. Host load and cache warmth were uncontrolled. This observation does not establish a strict causal saving
or an additional full-suite, scheduling or CI improvement.

Final static checks passed Prettier, Cypress lint, E2E TypeScript, test metadata, duplicate scenario names and diff
whitespace. Registry discovery passed 34 affected examples, 48 capability examples, 331 release-on examples across
45 specs, 26 release-off examples and one smoke example, with no undefined or ambiguous binding. Expanded capability
inventories confirm only the six named originals become the three retained names above; all other names, expanded
rows and tags match. The five controlled Creditor feature callers and one Minor Creditor Flow caller remain separate
from live setup. The unchanged Creditor and routed amendment component specs passed 35 and 24 tests; focused final
Minor Creditor, Creditor and Summary browser pairs passed 17, 13 and four examples respectively.

The first final normal three-worker functional attempt executed the complete 331-example/45-spec selection in
372.38s: worker results were 68/76, 152/152 and 103/103 passing, with eight failures and no skips or pending cases.
Five rejected-amendment accessibility examples and three checker-decision examples failed real fixture permission
preflight with HTTP 401 instead of 200. Runtime logs also contained missing/expired-token diagnostics during the
attempt, without request-level correlation establishing the exact cause. Report generation separately failed on
stale duplicate sources after processing 351 current and historical XML files. Current-only JUnit inventories match
all 331 discovered expanded names and multiplicities; 59 current cleanup receipts were empty. A fresh serial
invocation of those two unchanged feature specs then passed 20 examples without retries in 80.79s. That serial
pass does not establish the cause, pre-existence or repair of the parallel failures. All attempts are retained.

After preserving every attempt and using the existing generated-report preparation workflow, the final normal
three-worker regression passed all 331 examples across 45 specs in 359.90s, with worker totals 152, 76 and 103.
One configured retry was required: `Retain a completed draft on return and start fresh after confirmed cancellation`
initially expected the Order Terms Summary route but observed the task-list route; its retry passed. Final outcomes
had zero failed, skipped or pending examples. All three distinct worker Cucumber files and 45 current JUnit files
were inspected; expanded names, rows and tags exactly match release-on discovery. All 67 current owned cleanup
receipts were empty. Report generation succeeded with three worker inputs. The earlier undefined-thread report was
a stale serial leaf artifact, not evidence of worker-file collision. No assertion, timeout, retry setting or runtime
configuration changed. The initial 401 cause and cancellation timing failure remain unproven; these passes establish
neither a provider repair nor a new full-suite runtime gain.

Sanitised inventories, attempt summaries, exact commands, timings, draft PR/Security Vulnerability Assessment and
per-criterion Definition of Done are retained locally under ignored
`docs/superpowers/evidence/2026-11-06-creditor-order-terms/`. Pre-final weights contained 45 entries but their
originating successful full run was not independently verified; they were preserved rather than relabelled as a
proven baseline. The final successful full-run weights are separately archived. No production UI, executable,
dependency or coverage exclusion changed: production unit coverage, Sonar new-application-code coverage, Angular
build/lint, full component regression and new manual UI screenshots/screen-reader/zoom checks are not applicable
to this scope. Automated Axe, focus and keyboard results remain partial WCAG evidence. External Test mappings,
reviewer approval, QA, CI, deployment and ticket closure remain pending unless separately evidenced.

## Typing without incidental waits

Use per-call `{ delay: 0 }` for ordinary E2E text entry when typing cadence is not the behaviour under test.
Keep `.type()` so input events, validation, formatting and native length limits still run. Do not replace keyboard
activation with a click or apply a global command overwrite. The installed Cypress binary determines the default
keystroke delay; unversioned website defaults are not evidence of the installed behaviour.

Autocomplete needs explicit readiness after entering the query. For these unique queries, require a single visible
option matching the query or captured live label, then requery the input before Down/Enter. Keep existing lookup query/status/order assertions,
selection retention and live-service boundaries. Keystroke delay is not a substitute for waiting for options or
an asynchronous response. Do not wait for a second request when the journey legitimately caches a lookup.

The typing follow-up adds zero delay to 56 E2E text calls across party and Minor Creditor details, Central Authority
references, Order Details, Order Terms, comments/notes, review reasons, correction and recovery. The nine previously
optimised party inputs and three authentication inputs retain their options. Keyboard-only commands retain their
existing defaults; no positive delay is required as a readiness mechanism. Component tests follow the separate
[component setup policy](CYPRESS_COMPONENT_TESTING.md#efficient-form-setup): seed setup-only state and retain actual
input, validation, dirty-state and keyboard behaviour. No component zero-delay workaround is introduced.

A separate 6 November typing comparison used seven Central Authority functional/accessibility examples in the same
two ordered specs, one worker, Chrome 157, Node 24.22.2 and unchanged retries, with warmups excluded. Baseline
46.73/47.55/47.63s and final 35.95/36.64/37.00s give medians 47.55 and 36.64s: an observed 10.91s (22.94%) saving
for that selection only. All measured browser runs passed without retries. After the second final browser run
completed successfully, a local recording-shell edit caused exit 127; that exit and successful browser events are
retained, and the third sample ran separately. Host load/cache warmth limit attribution. This is separate from the
earlier consolidation benchmark and establishes no additional whole-suite, component or CI runtime saving.

Final follow-up verification passed the normal three-worker functional selection: 334 examples across 45 specs,
zero retries and 67 empty current owned cleanup receipts. Full components passed 1,239 tests across 45 specs;
current raw reporters were isolated from historical merged inputs. Earlier full attempts remain disclosed: stale
leaf reports first failed merging, then two live approvals returned HTTP 503. The affected checker feature later
passed 12 cases in isolation before the final parallel pass. These passes establish neither a cause nor a provider
repair. The 17 filesystem reporting tests and 13 Groovy hook-freshness scenarios also passed.

## Functional runner

CNP temporarily allows 60 minutes for the functional test stage. The override is set by `functionalTestTimeout(60)` in `Jenkinsfile_CNP`.

Headless functional runs bundle Cucumber features and their support code with esbuild using `e2e.tsconfig.json`.
Interactive E2E and smoke runs use Webpack. The RM release tags, retry policy and Cucumber execution summaries
apply to the same scenarios with either bundler.

Each parallel functional worker writes its compiled support files and failure screenshots to its own directory.
Jenkins includes the `worker-N/` screenshot directories under `functional-output/screenshots/<browser>/` in its
existing archives. When Cypress asset cleanup is enabled, the functional runner removes stale screenshot PNGs
from earlier serial or inactive workers. If cleanup fails it logs a warning and preserves the suite’s exit status.

The nightly **Functional Tests** stage runs one Cypress process to investigate agent disconnects under parallel load.
It uses `test:functional:serial` by default. On Fridays or when `ZephyrExecution` is enabled, it runs
`zephyr:test:functional --serial`, which forwards the flag to the functional runner before publishing the Cucumber report.

Jenkins restores functional scheduling weights from the last successful default selection. Tagged, directory-filtered
and extended runs keep those weights for the next build. A fresh checkout uses the scheduler defaults until a full
default run produces weights. Jenkins also publishes the original artifact filename for older consumers.

## Pipeline report retention

CNP prepares fresh generated report areas before the component and dev/staging functional gates. Preparation
preserves account evidence, root creation/cleanup ledgers, unknown data, weights and compiler inputs; see the
[component report contract](CYPRESS_COMPONENT_TESTING.md#pipeline-report-retention) for the exact cleanup
scope and local Groovy freshness harness. `corepack yarn test:reporting` verifies RM artifact packaging.
The metadata gate calls the existing published shared CLI directly, retaining its configured
`cypress/component/createDraftCasefile` and `cypress/e2e/functional/opal/features` scope. It does not establish
whole-suite component, login or smoke metadata coverage. Broader validation with precise existing-case
exceptions is deferred to shared-library support; no Jira ownership is invented.

Nightly finalizers copy only recognized final `cucumber-report.json` and `cypress-report-1.json` files from
shared staging into the attempted stage's artifact directory, then archive it before the next suite starts:

| Stage          | Shared source              | Stage snapshot directory                                      |
| -------------- | -------------------------- | ------------------------------------------------------------- |
| Component      | `functional-output/zephyr` | `functional-output/component/${browserToRun}/zephyr`          |
| Smoke          | `smoke-output/zephyr`      | `smoke-output/prod/${browserToRun}/zephyr`                    |
| Functional     | `functional-output/zephyr` | `functional-output/prod/${browserToRun}/zephyr`               |
| UAT-Technical  | `functional-output/zephyr` | `functional-output/prod/${browserToRun}/uat-technical/zephyr` |
| Legacy         | `functional-output/zephyr` | `functional-output/prod/${browserToRun}/legacy/zephyr`        |
| Chrome/Firefox | `functional-output/zephyr` | `functional-output/prod/${stageConfig.browserToRun}/zephyr`   |

Nightly restores available scheduling weights from the last successful RM nightly build. A cold or tagged
run can therefore start with no smoke or functional weights. The functional finalizer archives each available
cache file independently and publishes the current report aliases. Checkout clears stale workspace copies
before restoring the cache. To exercise the restore and publication paths locally, run
`java -cp "$GROOVY_JAR" groovy.ui.GroovyMain scripts/nightly-weights.test.groovy` with a Groovy 4 jar.

Before each enabled nightly suite, clear its shared Zephyr staging and current generated source reports.
Clear UAT's source HTML, NDJSON, shard XML, merged JUnit and previous `uat-technical` directory before
health/auth/test attempts. Preserve account-evidence ledgers and unrelated stage paths. Skipped stages do
not snapshot or publish prior results. CNP retains functional and smoke raw outputs before HTML publication.

UAT prepares its artifacts in `finally`, retaining raw NDJSON and XML after failed runs. Its existing
LaunchDarkly restoration also runs if artifact preparation, archiving or publication fails. These lifecycle
changes do not enable a stage, add an upload or change release/tag selection.

E2E `before:run` and `after:spec` handlers retain native Cypress stats, final-attempt errors and retry counts
in worker-specific `<messagesOutput>.results.json` files, independently of Cucumber. They contain test metadata
and redacted diagnostics, with no request/session capture. Native counts include pending and skipped tests:
Cucumber can discard entire features after a native hook failure, while JUnit can omit the skipped testcase entries.
Each worker resets its own results at run start; nightly removes all old worker results for the attempted suite.

At HTML publication, `scripts/cypress-execution-report.cjs` writes `execution-summary.html` and adds a visible
summary/link to the existing Cucumber page. Native Cypress totals are preferred; JUnit supplies additional hook
failures. Without native results, the page explicitly distinguishes declared JUnit totals from recorded testcases
and does not infer passes from missing cases. Merged XML is preferred over shards to avoid double counting.
Counts cover reported specs, so interrupted/missing workers can still leave incomplete evidence. The original
Cucumber details remain available. Missing Cucumber HTML receives an incomplete entry page linking to the summary.
Malformed evidence fails publication preparation and marks the build failed; test failures keep their original exit
status. Component reports retain the existing raw-evidence fallback.

CNP and nightly archive the enriched report directory after generation. Nightly also archives outstanding
`functional-output/draft-casefile-cleanup/**` receipts for live functional/browser/UAT runs. UAT copies native worker
results into its dedicated report directory alongside the raw NDJSON/XML. `corepack yarn test:reporting` covers
hook failures, worker isolation, skipped counts, retries, XML-only fallback, escaping/redaction, malformed evidence
and repeated publication. Shared-runner component/merging behaviour remains outside this change.

For local leaf or `--no-reset` runs, snapshot raw results before changing selections. Before a full parallel run,
archive earlier generated Cucumber NDJSON so the shared merger sees only current worker sources; a retained leaf
file can otherwise duplicate a feature source and fail report generation after browser cases pass. Preserve cleanup
receipts, account evidence and complete weights independently. Do not count stale or merged duplicate inputs as
current execution evidence.

Nightly publishes to Jira Cloud Project Opal (`PO`, ID `10013`) on Fridays or when `ZephyrExecution` is enabled.
The individual publication commands return the Java CLI’s exit status. The combined test-and-publish commands return the Cypress result.
Verify publication in Zephyr using the execution link or ID. Jenkins archives the generated reports independently.
See [Zephyr Automation](../README.md#zephyr-automation) for the client versions, component and credential setup.

## Running a Feature

Run a single feature file with:

```
yarn cypress run --browser chrome --spec 'cypress/e2e/functional/opal/features/manualAccountCreation/populateAndSubmit/PopulateAndSubmit.feature'
```

## Handling Real Product Bugs

- When a feature fails because of a real product bug, do not patch application behavior just to green the test.
- Skip or xfail the test if unavoidable and report the underlying issue in the task update.

## Unsaved changes and native leave-site dialogs

Journeys can register `beforeunload` listeners while data is unsaved. Browser reloads,
Cypress test isolation and navigation between specs can consequently open a native **Leave site?**
dialog and block a headless worker until the pipeline times out. A passing login worker does not
mean the other parallel workers completed.

`cypress/support/e2e.ts` installs a shared capture listener through `window:before:load`, before
application listeners are registered. It stops `beforeunload` propagation on every application window
so application listeners cannot cancel unloading during E2E runs. This applies across journeys to
reloads and scenario/spec transitions, including cleanup after a failing scenario. It is E2E support
code, not a production change; it also prevents other application unload listeners from running.
Keep this behaviour out of component support so guard tests can exercise the real listeners.

Do not use `window:confirm` to handle this native browser dialog. For application route-guard confirmations,
register a `cy.once('window:confirm', handler)` inside a queued `cy.then(...)` before clicking Cancel. This matches
the `opal-frontend` cancellation actions. The Creditor action leaves the application's `window.confirm` intact,
checks the received warning, and returns the requested boolean. An assertion after the click also requires the
warning to have been received, so an uncalled handler cannot silently pass. Keep the route and retained-edit
assertions so an incorrect outcome fails. Its handler is consumed by the next confirmation or removed by Cypress
at test end.
Cypress automatically handles these confirmations, so this does not prove native browser modal rendering or
Studio replay. Clean Cancel paths must still assert that no confirmation occurs.
Setting `window.onbeforeunload = null` alone does not remove Angular listeners registered with `addEventListener`.

Cypress 15.21.1 still relies on `unload` to clear its window listeners between page loads. Chromium's
[unload deprecation](https://developer.chrome.com/docs/web-platform/deprecating-unload) can prevent that cleanup:
later pages open the native confirmation while the test's `window:confirm` handler is never called. This was
reproduced in Chrome 155 interactive mode. `setupBrowserLaunch` merges `DeprecateUnload` into Chromium's existing
`--disable-features` argument so Cypress can install its handlers after navigation. It applies to both open and
run modes and preserves the other launch flags. This is a compatibility setting for Cypress-launched browsers;
the application guard and confirmation implementation are unchanged. Fully close and relaunch the Cypress
browser after changing this setting; rerunning the spec in an existing browser does not apply launch flags.
Reassess this setting when upgrading to a Cypress version that no longer depends on `unload`.

E2E refresh scenarios prove the resulting navigation and state reset with the native prompt suppressed.
They do not prove browser Leave/Cancel behaviour. Retain unit/component coverage of the actual guard
and verify native dialog behaviour separately in a browser without this E2E helper. Do not claim a
Cucumber dry run, or one passing parallel worker, as evidence of a completed functional suite.

## Screenshots and keyboard focus

In Cypress 15.21.1 open mode, restoring the runner after a screenshot can refocus the selected feature in the spec
sidebar. A screenshot immediately before a native keyboard action or focus assertion can therefore interfere with
the interaction being tested.

When this runner behaviour is confirmed, restrict documentary screenshots to run mode using
`!Cypress.config('isInteractive')`. Keep native keyboard actions, focus assertions and business outcome checks
enabled in both modes. Retain screenshots required for layout or accessibility evidence, and verify that their
placement does not interrupt subsequent keyboard checks.

## Live create-casefile QA prerequisites

Live QA scenarios observe HTTP requests without replacing responses. Each scenario starts an independent casefile,
uses synthetic entered data, reopens pages to prove local retention, and stops before submission, except for the
single live submission scenario described below. Missing accounts,
reference data or release configuration must fail clearly; do not skip or substitute mocks for a failed prerequisite.

| Prerequisite        | Required configuration                                                                       |
| ------------------- | -------------------------------------------------------------------------------------------- |
| Release             | `release-1c-rm-create-case-files=true`                                                       |
| Authorised account  | ACTIVE; Maintenance domain; `CREATE_MANAGE_DRAFT_CASEFILES` / API permission ID 21 for BU 44 |
| Denied account      | ACTIVE; Maintenance domain; no permission 21 for BU 44; distinct from authorised account     |
| Countries           | Active dataset containing United Kingdom and at least two other distinct Country names       |
| Applications        | At least one active record with `application_group=Create Casefile`                          |
| Central Authorities | At least two active BU 44 records with `central_authority=true`                              |

The selected features authenticate through the shared `I am authenticated with email {string}` binding, using the
existing provisioned synthetic usernames `opal-test@dev.platform.hmcts.net` (creator) and
`opal-test-4@dev.platform.hmcts.net` (denied user), as the Fines suites do. Sessions are cached by the supplied username.
Both users are already provisioned by User Service. Each scenario still owns a new draft; do not create users or
change permissions as a test side effect.

Local/PR sign-in uses the passwordless stub and requires only the username supplied by the feature. No separate
role-account environment variables are required. The live User Service must provide ACTIVE Maintenance membership
and the BU 44 permission state above. The explicit permission preflight reads the actual `/api/user-state` response
(`domains.maintenance`) after shared authentication. This preflight verifies existing access and never provisions or
changes it; authentication or existing-access failures fail setup.

If shared login stalls or reaches `/account-created`, inspect the actual `/api/user-state` status and safe diagnostic
details before attributing the failure to provisioning. Check the configured local User Service and required cache
dependencies, including Redis, as applicable; a dependency failure can prevent user-state resolution. Do not change
accounts, permissions, guards, or authentication stubs to make the run pass. Record and correct the evidenced local
prerequisite, then rerun the affected selection. Keep credentials, tokens, and user data out of diagnostic reports.

| Environment variable      | Purpose                                                         |
| ------------------------- | --------------------------------------------------------------- |
| `TEST_URL`                | Frontend browser target                                         |
| `OPAL_TEST_USER_EMAIL`    | Existing global test email mapping used by other suite callers  |
| `OPAL_TEST_USER_PASSWORD` | Existing shared SSO password, mapped to `CYPRESS_TEST_PASSWORD` |

Microsoft SSO retains the existing shared password environment configuration. Full browser SSO remains unverified
by the local passwordless runs. Other suites may still require the existing global email/password mappings.
Country and Central Authority lookups may be cached within a journey, so replay must not await another request.

### Start, navigate and live submission (PO-10273)

The live submission scenario carries `@retries(0)`, which overrides the run configuration for that scenario:
each execution creates one synthetic submitted record, records its ID in memory for cleanup and must never be retried automatically.

PO-10273 reuses the maintained Individual and Organisation party, Central Authority, Order Details, Check Case Details,
shared permission and accessibility owners. Existing scenarios prove supported starts, locally retained progress,
ordered task unlocking and task-list accessibility. Only the REMO Out (CMS) start-only scenario and the live full
submission scenario are new; the permission outline adds the journey-entry and task-list examples.

`CheckCaseDetails.feature` contains exactly one live full submission scenario. It completes one synthetic draft using
the existing live party, Order Details and MAT/Applicant creditor flows, then supplies the mandatory payment tasks.
It observes the real create POST, requires HTTP 201 with a positive safe-integer ID and status `SUBMITTED`, and checks
submission confirmation, focus and the single create request. Create a new case then proves journey clearing.
Per the developer clarification confirmed on 21 October 2026, displaying the generated Draft Casefile ID in the
confirmation panel belongs to future work outside PO-10273. The saved ticket export still lists that display check;
this agreed scope change supersedes it for this branch. Backend receipt-ID validation and early capture for cleanup
remain required. Other scenarios in that feature retain controlled submission responses.

The live scenario records the observed ID before later assertions and attempts cleanup after passing and failing
scenarios. No cleanup runs until creation has actually been observed. This QA change has no `src` delta. Keep the
scenario-level `@retries(0)` to avoid replaying a real submission after an assertion or cleanup failure; the remaining
scenarios use the shared retry configuration.

Discovery proves binding and selection only. Live execution must verify confirmation, cleared journey state and
successful authenticated cleanup against the actual target services.

```bash
TEST_URL=http://localhost:5000 \
TAGS='@JIRA-STORY:PO-10273 and not @skip' CYPRESS_TAGS='@JIRA-STORY:PO-10273 and not @skip' \
corepack yarn test:functional:serial --browser=chrome \
  --spec 'cypress/e2e/functional/opal/features/createDraftCasefile/IndividualCaseParties.feature,cypress/e2e/functional/opal/features/createDraftCasefile/OrganisationCaseParties.feature,cypress/e2e/functional/opal/features/createDraftCasefile/CentralAuthorityDetails.feature,cypress/e2e/functional/opal/features/createDraftCasefile/OrderDetails.feature,cypress/e2e/functional/opal/features/createDraftCasefile/CheckCaseDetails.feature,cypress/e2e/functional/opal/features/createDraftCasefile/CasefilePermissions.feature,cypress/e2e/functional/opal/features/createDraftCasefile/IndividualCasePartiesAccessibility.feature,cypress/e2e/functional/opal/features/createDraftCasefile/OrderDetailsAccessibility.feature,cypress/e2e/functional/opal/features/createDraftCasefile/CheckCaseDetailsAccessibility.feature'
```

Cleanup uses the Maintenance contract documented in `docs/DRAFT_CASEFILE_TEST_CLEANUP.md` in
`opal-maintenance-service`. The implementation is now merged into Maintenance `master` (merge `d3123e7`, PR 302). The live scenario creates a fresh marker matching
`^E2E-[0-9a-f]{16}$`, using a random 16-digit suffix so the field's uppercasing preserves the exact marker. It
enters it through Central Authority's REMO Reference field, saves/reopens it, and checks the real
POST payload contains the same value at `casefile.respondent_account.remo_reference`. No POST response is substituted.
The response listener records the positive safe-integer ID and exact marker synchronously before later assertions.
Controlled receipt IDs are never registered.

`cypress/support/draftCasefiles.ts` installs one `afterEach` through the shared E2E support file. It runs locally and
in deployed CI, including after assertion failures. Before any deletion, every captured ID/marker and frontend target
is written to `functional-output/draft-casefile-cleanup/`. Cleanup sends
`DELETE /opal-maintenance-service/testing-support/draft-casefiles/{id}` with `Test-Run-Reference` through the existing
authenticated frontend proxy/session. There is no new token handling, cleanup identity configuration, BU parameter,
body, GET lookup, ETag or If-Match. The backend checks permission 21 in the stored BU and original submitter identity,
exact persisted marker, unvalidated SUBMITTED status and absence of account links.

Only 204 succeeds (including already absent), removing that receipt from the outstanding collection and ledger.
Non-204 responses are collected across targets and fail the hook; 404 means unavailable/disabled, not successful
cleanup. Requests have a 15-second timeout, no redirects or automatic retries, and no request logging. A transport
failure fails the hook immediately; all receipts have already been written for a separately authorised retry.
CNP's existing `afterAlways` hooks archive `functional-output/**` in dev and staging. Preserve local reports before
another runner invocation resets output. Browser/process termination before teardown can still lose an in-memory
receipt, and a lost POST response cannot be recovered through this endpoint. No automatic recovery is claimed.

Enable `opal-maintenance-service.java.environment.TESTING_SUPPORT_ENDPOINTS_ENABLED=true` in frontend-owned dev and
staging deployments used by E2E. Base values explicitly set it false; keep production false. This single shared flag
has no application environment allowlist. Backend-owned overlays do not configure the frontend subchart. Remove
obsolete `DRAFT_CASEFILE_CLEANUP_*` and `OPAL_DEPLOYMENT_ENVIRONMENT` overrides; no such settings are needed here.
Standalone Maintenance Compose enables the flag, and shared Docker inherits `.env.shared`.

Maintenance cleanup is merged into `master`, so the frontend PR no longer needs the temporary
`enable_keep_helm` / `enable_opal_maintenance_service:pr-302` image selection labels. Use the normal deployment image
and verify that the actual deployed build contains the merged implementation. A local source merge or a mutable
`latest` tag alone does not prove the deployed image's contents. Frontend-owned dev/staging subchart enablement is
still required; production must remain disabled.

The normal CNP selection uses `cypress/e2e/functional/opal/**/*.feature` and
`not @skip and not @R1CRmCreateCaseFilesOff and not @R1CRmAccountDetailsOff`, so it includes the PO-10273 live scenario and its shared cleanup hook.
`run_tag:` and `test_*` labels can narrow selection; inspect them before treating a green run as evidence. Backend
Gradle CI does not execute Cypress. Confirm the scenario in the frontend functional report, along with authenticated
permission 21, reference-data lookups and the enabled create-casefile release in the actual target environment.

The receipt collection uses Cypress env because module-local state is not shared between independently bundled
support and feature files. Cleanup leaves Accept unrestricted: success has no body, and backend errors use
`application/problem+json`. Verify cleanup through the live submission scenario and retain its outcome in the PR's
test evidence.

Cleanup failure regressions run in the existing Cypress component suite at
`cypress/component/createDraftCasefile/draft-casefile-cleanup.cy.ts`. The spec installs the real `afterEach` hook,
uses the real Cypress command queue and receipt files, and controls only the DELETE request boundary. It covers
non-204 failures (400, 401, 403, 404, 409, 500 and 503) mixed with a successful deletion, plus transport failure on
the first request and after a 204. Assertions require hook failure, preservation of every outstanding ID/marker in
memory and on disk, and persistence of all targets before the first request. Only successful receipts may be cleared.
An assertion after cleanup requires the expected failure to have occurred, so silently accepting a failed deletion
fails the regression test. Synthetic fixture ledgers are reset between tests and cleared after verification.
This is controlled helper coverage; the live submission scenario remains the authenticated integration check.

```bash
corepack yarn exec cypress run --component --browser chrome \
  --spec cypress/component/createDraftCasefile/draft-casefile-cleanup.cy.ts
```

Run the individual capture and retention outcome with:

```bash
corepack yarn test:functional:serial --browser=chrome --spec 'cypress/e2e/functional/opal/features/createDraftCasefile/IndividualCaseParties.feature'
```

The scenario requires live Country ordering, both party statuses Provided, reopened field values, and zero draft
creation POSTs. Keyboard interactions and Axe scans provide partial accessibility evidence; specialist WCAG 2.2 AA
assurance remains separate. Positive order-details scenarios must supply a valid Date order made: the QA ticket's
required-versus-optional wording differs from current product validation, which this test work does not change.

## Shared casefile permission coverage

`CasefilePermissions.feature` runs exactly nineteen unique protected routes with the release enabled. Each example first
checks the authorised user's live ACTIVE Maintenance state and BU 44 `CREATE_MANAGE_DRAFT_CASEFILES` / API permission
ID 21, then opens the released case-type page. It explicitly authenticates the provisioned denied username and checks
live ACTIVE status, Maintenance domain and absence of permission 21 for BU 44 before attempting direct task navigation.
Another BU permission is not required; an existing user with another BU membership is acceptable when BU 44 permission
21 is absent. The tests use actual route guards without role changes, injected store state or mocked denial responses.

Require `release-1c-rm-create-case-files=true` for all anonymous LaunchDarkly test contexts, rather than a percentage
rollout. The positive entry check prevents a release-off failure from masquerading as permission rejection. The
existing release-off features remain separate because they exercise a different denial cause.

Shared respondent and Central Authority Examples carry both `@JIRA-STORY:PO-10275` and `@JIRA-STORY:PO-10276`, so
selection by either party ticket includes both shared routes. Individual and organisation applicant Examples carry
the corresponding party ticket; Order Details carries `@JIRA-STORY:PO-10277`, and the four Order Term routes carry
`@JIRA-STORY:PO-10278`. Minor Creditor details, summary and removal carry `@JIRA-STORY:PO-10280`.
The Order Term creditor route carries `@JIRA-STORY:PO-10279`.
Journey entry and task list carry `@JIRA-STORY:PO-10273`.
Interest and Indexation and Managing Payments carry `@JIRA-STORY:PO-10281`.
The outline carries epic PO-6506.

```bash
corepack yarn test:functional:serial --browser=chrome --spec 'cypress/e2e/functional/opal/features/createDraftCasefile/CasefilePermissions.feature'
```

## Review and submission QA (PO-10283)

The PO-10283 selection extends the existing live scenario and adds controlled comments, optional omission and
rejection/retry coverage. Each scenario owns an independent browser-created local draft.
The rejection is an intercepted HTTP 400, followed by an explicitly requested controlled success; it does not prove a
live service failure or persistence rollback.

The existing live scenario observes the real HTTP 201 receipt, requires a positive generated ID and `SUBMITTED` status,
and proves state clearing and blocked re-entry to submitted forms. It retains
PO-10273 ownership and disables automatic scenario retries. Cleanup records only observed live IDs and their saved
test-run markers, then uses the Maintenance contract described above. Before running it, verify the selected backend
image contains that implementation, test support is enabled in the target environment and the release is enabled.
A client 204 alone does not establish the backend's transactional semantics.

The user has deferred generated-ID display and cases-in-review onward navigation to future work. These are outside
this branch's agreed QA scope. The backend receipt ID is still validated and captured before assertions for cleanup.
When the onward route is agreed, add native keyboard activation and assert an independently specified page outcome.
Automated Axe and keyboard checks are partial accessibility evidence.

Use the configured `TEST_URL`; the examples below use the local frontend on port 5000.
Discover the four selected review scenarios (the retained live scenario plus three controlled scenarios) without
browser execution:

```bash
TEST_URL=http://localhost:5000 TAGS='@R1CRmCreateCaseFiles and @JIRA-STORY:PO-10283 and not @skip' CYPRESS_TAGS='@R1CRmCreateCaseFiles and @JIRA-STORY:PO-10283 and not @skip' corepack yarn test:functional:serial --browser=chrome --spec 'cypress/e2e/functional/opal/features/createDraftCasefile/CheckCaseDetails.feature' --env dryRun=true
```

Run only the three controlled scenarios by excluding the live scenario's PO-10273 tag. Record actual results rather
than claiming browser acceptance from discovery:

```bash
TEST_URL=http://localhost:5000 TAGS='@R1CRmCreateCaseFiles and @JIRA-STORY:PO-10283 and not @JIRA-STORY:PO-10273 and not @skip' CYPRESS_TAGS='@R1CRmCreateCaseFiles and @JIRA-STORY:PO-10283 and not @JIRA-STORY:PO-10273 and not @skip' corepack yarn test:functional:serial --browser=chrome --spec 'cypress/e2e/functional/opal/features/createDraftCasefile/CheckCaseDetails.feature'
```

Run the sole live submission scenario only after the runtime prerequisites above are evidenced. Expect one live create
POST, a valid backend receipt, blocked re-entry and a 204 cleanup for its ID and exact marker:

```bash
TEST_URL=http://localhost:5000 TAGS='@R1CRmCreateCaseFiles and @JIRA-STORY:PO-10283 and @JIRA-STORY:PO-10273 and not @skip' CYPRESS_TAGS='@R1CRmCreateCaseFiles and @JIRA-STORY:PO-10283 and @JIRA-STORY:PO-10273 and not @skip' corepack yarn test:functional:serial --browser=chrome --spec 'cypress/e2e/functional/opal/features/createDraftCasefile/CheckCaseDetails.feature'
```

The final focused selection combines functional review, accessibility and permission coverage. It includes the live
scenario, so keep this as discovery until the runtime prerequisites are met:

```bash
TEST_URL=http://localhost:5000 TAGS='@R1CRmCreateCaseFiles and @JIRA-STORY:PO-10283 and not @skip' CYPRESS_TAGS='@R1CRmCreateCaseFiles and @JIRA-STORY:PO-10283 and not @skip' corepack yarn test:functional:serial --browser=chrome --spec 'cypress/e2e/functional/opal/features/createDraftCasefile/CheckCaseDetails.feature,cypress/e2e/functional/opal/features/createDraftCasefile/CheckCaseDetailsAccessibility.feature,cypress/e2e/functional/opal/features/createDraftCasefile/CasefilePermissions.feature' --env dryRun=true
```

### Local verification, 21 October 2026

After merging the latest PO-10273, focused discovery selected all eight PO-10283 examples. Actual Chrome execution
using the normal CNP tag expression passed all 30 affected examples: nine review/submission, two accessibility and
nineteen permission examples, with no retries, pending or skipped cases. The accessibility examples completed ten Axe
scans. The live scenario received HTTP 201 and its authenticated cleanup completed with HTTP 204; the receipt ledger
was empty afterwards, and a read-only database query confirmed draft 15 was absent and no draft casefiles remained.

```bash
TEST_URL=http://localhost:5000 TAGS='not @skip and not @R1CRmCreateCaseFilesOff and not @R1CRmAccountDetailsOff' CYPRESS_TAGS='not @skip and not @R1CRmCreateCaseFilesOff and not @R1CRmAccountDetailsOff' corepack yarn test:functional:serial --browser=chrome --spec 'cypress/e2e/functional/opal/features/createDraftCasefile/CheckCaseDetails.feature,cypress/e2e/functional/opal/features/createDraftCasefile/CheckCaseDetailsAccessibility.feature,cypress/e2e/functional/opal/features/createDraftCasefile/CasefilePermissions.feature'
```

Also passed: `corepack yarn prettier`, `corepack yarn lint:cypress`, `corepack yarn lint:ng`,
`corepack yarn tsc -p e2e.tsconfig.json --noEmit`, `corepack yarn check:cypress:test-metadata`,
`corepack yarn find:duplicate:scenarios`, and `corepack yarn test` (1,854 tests).
The merge preserved the child branch's scenario names, tags and Examples rows. The default CNP functional glob and tag
expression select these features and the shared support hook. Deployed CI execution and QA sign-off remain unverified.
For a deployed run, enable the create-casefile release, provision the documented accounts/reference data and enable
Maintenance test support in dev/staging; expect the same submission, permission denial and cleanup outcomes.

Production build, component tests, new-code coverage and UI screenshots were not repeated: this QA change alters no
application source, UI or dependencies, and Sonar measures `src/`. No coverage exclusions were added. Automated Axe
and keyboard results do not replace human assistive-technology verification of the comments, review, error and
confirmation pages. The intercepted rejection proves frontend retention/retry, not a live backend rejection.

## Integrated live QA selection and evidence

For PO-10275, PO-10276 and PO-10277, select both tag variables explicitly so a pipeline filter cannot remove the
permission examples. The enabled release must apply to every test context. This focused selection expands to 15
scenarios: two mandatory-party outcomes, two authority outcomes, one order outcome, five permission routes and five
accessibility outcomes. The retained REMO Out authority examples carry PO-9804 and are outside this QA selection.

```bash
TAGS='@R1CRmCreateCaseFiles and (@JIRA-STORY:PO-10275 or @JIRA-STORY:PO-10276 or @JIRA-STORY:PO-10277) and not @skip' \
CYPRESS_TAGS='@R1CRmCreateCaseFiles and (@JIRA-STORY:PO-10275 or @JIRA-STORY:PO-10276 or @JIRA-STORY:PO-10277) and not @skip' \
corepack yarn test:functional:serial --browser=chrome --spec 'cypress/e2e/functional/opal/features/createDraftCasefile/IndividualCaseParties.feature,cypress/e2e/functional/opal/features/createDraftCasefile/OrganisationCaseParties.feature,cypress/e2e/functional/opal/features/createDraftCasefile/CentralAuthorityDetails.feature,cypress/e2e/functional/opal/features/createDraftCasefile/OrderDetails.feature,cypress/e2e/functional/opal/features/createDraftCasefile/CasefilePermissions.feature,cypress/e2e/functional/opal/features/createDraftCasefile/IndividualCasePartiesAccessibility.feature,cypress/e2e/functional/opal/features/createDraftCasefile/OrganisationCasePartiesAccessibility.feature,cypress/e2e/functional/opal/features/createDraftCasefile/CentralAuthorityDetailsAccessibility.feature,cypress/e2e/functional/opal/features/createDraftCasefile/OrderDetailsAccessibility.feature'
```

Run affected existing Order Details and Central Authority functional/accessibility features with both `TAGS` and
`CYPRESS_TAGS` set to `@R1CRmCreateCaseFiles and not @skip`, then run
`corepack yarn test:smoke:serial --browser=chrome` to check existing login callers. Preserve each run's generated
reports before the next runner invocation resets its output. Inspect and redact account identifiers, credentials,
tokens and personal information before retaining or sharing reports or screenshots. Record the actual expanded
scenario count, command exit code, browser version and safe environment alias; zero tests or skipped denial examples
are failed verification. Local passwordless authentication and live local APIs do not prove deployed SSO behavior.

Axe and the scenario keyboard interactions provide partial accessibility evidence. Specialist follow-up should verify
keyboard-only navigation and visible focus across every page, screen-reader announcements and accessible names on
expanded controls, and magnification behavior, using the same enabled release and provisioned authorised account.
Required metadata checks still apply to the full configured scope; missing confirmed Jira identifiers must be resolved
from authoritative ticket context rather than guessed or excluded.

## Order Terms QA (PO-10278)

The representative MAT dataset is a prerequisite for this bounded QA pack. The active Order Term list must include
MAT; its detail must supply a title and a nonempty JSON parameter array. Require mandatory `amount` with a supported
money/decimal type permitting 10, 20 and 25, and inherited `frequency` (Monthly from saved Order Details). Optional
`expiry`/`expiry_date` and `arrears` are supported. The observed MAT also requires `Creditor` and `Respondent`
(`text-60`), `Payment` (`menu-radio`, including `Payable through the Court`) and `Commencement` (`date`). When present,
the tests complete these fields with synthetic labels, the observed Court option and 01/01/2026 after checking the
metadata bounds. Replay verifies their retained values before an amount-only amendment. Unknown fields fail the
bounded fixture guard. This is a test-data contract, not a restriction on product Results.
The tests compare prompts and rendered controls with the observed metadata without using the production mapper.
The Major Creditor lookup must return HTTP 200 with a `refData` array scoped to active BU 44 non-Central-Authority
records. An empty array is valid for these Applicant creditor journeys. These scenarios use real reference data and
independent drafts; they observe that no draft-casefile POST occurs and stop before submission.

Select seven expanded scenarios: two Order Term outcomes, one accessibility journey and four permission routes
(summary, selection, MAT input and removal). The live summary journey explicitly checks abandoned removal, amendment and confirmed removal in sequence; the
separate Order Terms example remains independent. Existing mocked regressions retain scenario-local setup.

```bash
TEST_URL=http://localhost:5000 \
TAGS='@JIRA-STORY:PO-10278 and not @skip' CYPRESS_TAGS='@JIRA-STORY:PO-10278 and not @skip' \
corepack yarn test:functional:serial --browser=chrome --spec 'cypress/e2e/functional/opal/features/createDraftCasefile/OrderTerms.feature,cypress/e2e/functional/opal/features/createDraftCasefile/OrderTermsSummary.feature,cypress/e2e/functional/opal/features/createDraftCasefile/OrderTermsAccessibility.feature,cypress/e2e/functional/opal/features/createDraftCasefile/CasefilePermissions.feature'
```

Use the configured frontend target for `TEST_URL`; localhost is the local execution example. To include affected
original regressions, run the same specs with both tag variables set to `@R1CRmCreateCaseFiles and not @skip`.
Preserve reports before the next runner resets output. Axe scans cover selection, input, summary, removal,
cancellation and removal success, alongside keyboard activation of continuation/removal controls. These are partial
accessibility evidence; specialist screen-reader, focus and magnification assurance remains separate.

## Minor Creditor QA (PO-10280)

The live scenarios reuse the Order Terms prerequisites above. Each scenario creates its own draft and Minor Creditor
through the real UI, checks the complete visible Country ordering against the observed active Country names, and
asserts that no draft-casefile POST occurs. Functional coverage uses bank type None for both Individual and Organisation.
Change, confirmed removal and abandoned removal are exercised from the locally saved Minor Creditor review page.
Final acceptance separately proves the expected Minor name is associated with its stable Order Term card. These
scenarios cover the review actions currently provided by the product; accepted Order Term cards expose term actions.
Removal checks the success banner, absence from Minor choices and fresh blank details on reopening.

The controlled PO-9809 unsaved-details sequence now checks declined cancellation retention before accepted discard
in the same draft; this does not combine the six live PO-10280 outcomes. The inherited controlled PO-9813
`Return from removal without changing the reviewed creditor` journey retains abandonment before confirmed removal,
success/dismissal, absent Minor choice and no draft write. Independent fresh review/removal states remain in the
[Minor removal component spec](../cypress/component/createDraftCasefile/minorCreditor/minor-creditor-removal.cy.ts);
[Minor accessibility](../cypress/e2e/functional/opal/features/createDraftCasefile/MinorCreditorAccessibility.feature)
retains separate broad conditional-bank/review/removal coverage.

Select eleven expanded examples: six functional outcomes, two accessibility journeys and three permission routes:

```bash
TEST_URL=http://localhost:5000 \
TAGS='@JIRA-STORY:PO-10280 and not @skip' CYPRESS_TAGS='@JIRA-STORY:PO-10280 and not @skip' \
corepack yarn test:functional:serial --browser=chrome --spec 'cypress/e2e/functional/opal/features/createDraftCasefile/MinorCreditor.feature,cypress/e2e/functional/opal/features/createDraftCasefile/MinorCreditorAccessibility.feature,cypress/e2e/functional/opal/features/createDraftCasefile/CasefilePermissions.feature'
```

Use the configured frontend target for `TEST_URL`. Run the same three specs with both tag variables set to
`@R1CRmCreateCaseFiles and not @skip` for the retained non-UK bank, pending review, cancellation and removal regressions.
Preserve generated reports before each run and clear only generated report outputs if stale XML is retained.
Both identity accessibility journeys reopen the real details page and scan UK, non-UK and None conditional bank
controls, review, removal confirmation, abandoned removal and removal success. Keyboard activation uses focused
controls, with native Enter for anchors. Axe and these interactions provide partial accessibility evidence.
Specialist follow-up must check full keyboard traversal and visible focus, screen-reader names and announcements,
and magnification using the enabled release and provisioned creator; expect reachable controls, correctly announced
state and no lost content. Only the shared `aria-allowed-attr` exemption applies.

## Order Term creditor QA (PO-10279)

PO-10279 follows the implemented Order Term creditor choices: Applicant,
active BU 44 non-Central-Authority Major Creditor, and an existing Minor Creditor
on the same order. The approved draft's Central-Authority-as-creditor scenario
was superseded by the user's 14 October 2026 scope clarification. Central
Authorities remain covered by their separate existing task; this pack does not
claim that stale scenario passed, skip it as a defect, or change product behavior.

Applicant and Minor Creditor journeys observe the real Major lookup and accept an empty `refData` array while
retaining the HTTP status, query and returned-record scope assertions. Only `Retain a sample Major Creditor by its
identity` and `applicant and Major Creditor selection states are accessible` supply a scenario-local controlled Major
response through `a sample Major Creditor is available for selection`. They reuse the existing synthetic BU 44,
active, non-Central-Authority fixture; authentication, permissions and other reference-data requests remain live.
These two scenarios prove frontend selection, identity retention, replay and accessibility with supplied reference
data. A passing run does not prove the live Major Creditor endpoint supplies selectable records. Live Major Creditor
integration remains pending suitable reference data in each target environment; the DEV-only seed does not provision
staging. Remove the controlled setup when restoring that live integration coverage.

Major selection and replay use the supplied response's observed ID and name. Same-order Minor reuse captures the actual
radio value and checks both term cards plus exactly one retained option. Each scenario owns a new
draft and stops before submission. Existing mocked validation, cancellation, reload and removal
regressions retain isolated setup. Accessibility scans cover initial Applicant, revealed Major,
checked reused Minor and retained summary states, with keyboard Continue activation; these are
partial accessibility evidence and require the separate specialist assurance described above.

Select seven expanded examples: four functional outcomes, two accessibility journeys and one permission route:

```bash
TEST_URL=http://localhost:5000 \
TAGS='@JIRA-STORY:PO-10279 and not @skip' CYPRESS_TAGS='@JIRA-STORY:PO-10279 and not @skip' \
corepack yarn test:functional:serial --browser=chrome \
  --spec 'cypress/e2e/functional/opal/features/createDraftCasefile/Creditor.feature,cypress/e2e/functional/opal/features/createDraftCasefile/CreditorAccessibility.feature,cypress/e2e/functional/opal/features/createDraftCasefile/CasefilePermissions.feature'
```

Repeat those specs with both tag variables set to `@R1CRmCreateCaseFiles and not @skip` for affected regressions.

## Integrated Order Terms and creditor QA

Select PO-10278, PO-10279 and PO-10280 together using both tag variables. This selection expands to exactly 25
examples; the eleven permission routes tagged to other QA stories are outside this selection. The complete shared
permission outline has nineteen unique routes, including the two journey routes for PO-10273 and the two payment
routes for PO-10281.

| QA story | Functional | Accessibility | Permission | Total |
| -------- | ---------: | ------------: | ---------: | ----: |
| PO-10278 |          2 |             1 |          4 |     7 |
| PO-10279 |          4 |             2 |          1 |     7 |
| PO-10280 |          6 |             2 |          3 |    11 |
| Total    |         12 |             5 |          8 |    25 |

Use the configured frontend target in `TEST_URL`; localhost below is the local execution example. The enabled release,
provisioned creator/denied accounts, Countries, active Create Casefile application and representative MAT metadata
are prerequisites. Applicant and Minor journeys permit an empty live Major lookup; only the two Major-selection
scenarios use the controlled response described above. Do not change users, permissions, reference data or flags as a
test side effect. Each scenario owns an independent draft and stops before submission. Missing prerequisites fail
explicitly. The superseded Central Authority scenario belongs to the separate implemented authority task;
it is neither claimed as passing creditor coverage nor skipped as a product defect.

First run discovery to verify selection and bindings, then remove `--env dryRun=true` for actual browser evidence:

```bash
TEST_URL=http://localhost:5000 TAGS='@R1CRmCreateCaseFiles and (@JIRA-STORY:PO-10278 or @JIRA-STORY:PO-10279 or @JIRA-STORY:PO-10280) and not @skip' CYPRESS_TAGS='@R1CRmCreateCaseFiles and (@JIRA-STORY:PO-10278 or @JIRA-STORY:PO-10279 or @JIRA-STORY:PO-10280) and not @skip' corepack yarn test:functional:serial --browser=chrome --spec 'cypress/e2e/functional/opal/features/createDraftCasefile/OrderTerms.feature,cypress/e2e/functional/opal/features/createDraftCasefile/OrderTermsSummary.feature,cypress/e2e/functional/opal/features/createDraftCasefile/OrderTermsAccessibility.feature,cypress/e2e/functional/opal/features/createDraftCasefile/MinorCreditor.feature,cypress/e2e/functional/opal/features/createDraftCasefile/MinorCreditorAccessibility.feature,cypress/e2e/functional/opal/features/createDraftCasefile/Creditor.feature,cypress/e2e/functional/opal/features/createDraftCasefile/CreditorAccessibility.feature,cypress/e2e/functional/opal/features/createDraftCasefile/CasefilePermissions.feature' --env dryRun=true
```

A dry run does not execute browser steps. Require 25 actual passing examples with zero failed, pending or skipped
examples, including eight denied-account routes. Record the command, exit code, expanded counts, browser version,
safe environment alias and tested commit. Real-service QA observes HTTP traffic without replies/static responses;
existing mocked regressions keep their scenario-local setup and original implementation-story tags.

Preserve every report before the runner resets output. Use separate directory creation and copy commands:

```bash
mkdir -p docs/superpowers/plans/2026-10-14-order-terms-creditors-evidence/qa-reports
cp -R functional-output/. docs/superpowers/plans/2026-10-14-order-terms-creditors-evidence/qa-reports/
```

Keep raw outputs local and ignored. Inspect and redact account identifiers, credentials, tokens, payloads and personal
information before retaining or sharing evidence. Remove unreviewed HTML/image attachments from a shareable copy;
never commit raw reports or screenshots. If old XML survives a runner reset, preserve the run first and clear only
its generated Chrome reports before the next run. No Jira or Zephyr publication is part of this workflow.

Run the full changed-capability/prerequisite regression selection, then preserve its reports before smoke:

```bash
TEST_URL=http://localhost:5000 TAGS='@R1CRmCreateCaseFiles and not @skip' CYPRESS_TAGS='@R1CRmCreateCaseFiles and not @skip' corepack yarn test:functional:serial --browser=chrome --spec 'cypress/e2e/functional/opal/features/createDraftCasefile/OrderTerms.feature,cypress/e2e/functional/opal/features/createDraftCasefile/OrderTermsInput.feature,cypress/e2e/functional/opal/features/createDraftCasefile/OrderTermsInputAccessibility.feature,cypress/e2e/functional/opal/features/createDraftCasefile/OrderTermsSummary.feature,cypress/e2e/functional/opal/features/createDraftCasefile/OrderTermsSummaryAccessibility.feature,cypress/e2e/functional/opal/features/createDraftCasefile/OrderTermsAccessibility.feature,cypress/e2e/functional/opal/features/createDraftCasefile/Creditor.feature,cypress/e2e/functional/opal/features/createDraftCasefile/CreditorAccessibility.feature,cypress/e2e/functional/opal/features/createDraftCasefile/MinorCreditor.feature,cypress/e2e/functional/opal/features/createDraftCasefile/MinorCreditorAccessibility.feature,cypress/e2e/functional/opal/features/createDraftCasefile/OrderDetails.feature,cypress/e2e/functional/opal/features/createDraftCasefile/OrderDetailsAccessibility.feature,cypress/e2e/functional/opal/features/createDraftCasefile/IndividualCaseParties.feature,cypress/e2e/functional/opal/features/createDraftCasefile/CasefilePermissions.feature'
TEST_URL=http://localhost:5000 corepack yarn test:smoke:serial --browser=chrome
```

Smoke writes its reports to `smoke-output/`. The component runner resets both `functional-output/` and
`smoke-output/`, so preserve smoke reports before starting the component pre-flight:

```bash
mkdir -p docs/superpowers/plans/2026-10-14-order-terms-creditors-evidence/smoke-reports
cp -R smoke-output/. docs/superpowers/plans/2026-10-14-order-terms-creditors-evidence/smoke-reports/
```

This regression includes retained Order Term input/summary validation, failure, cancellation and reload cases,
Minor Creditor bank/review/removal cases, creditor choices, Order Details, mandatory parties and all nineteen permission
routes. Complete the local pre-flight in [SONAR.md](SONAR.md), E2E TypeScript, the full configured Jira metadata policy
and duplicate-scenario scan. A passing createDraftCasefile-only metadata check supplements the full policy result;
missing authoritative Jira identifiers in other configured features remain an unmet required check. Do not invent
identifiers or add exclusions to produce a pass.

Creditor changes/removals cover locally saved review state; acceptance into a stable Order Term and same-order reuse
are separate positive outcomes. Shared-creditor deletion semantics and a post-acceptance creditor card action are
outside this pack. Axe scans and browser keyboard/focus assertions provide partial accessibility evidence. Specialist
follow-up must cover keyboard-only navigation and visible focus across these pages, screen-reader announcements and
accessible names on summary actions/notices, and magnification. Local passwordless execution does not establish
deployed SSO behavior. Keep CI, external security/Sonar checks, reviewer approval, specialist QA and deployment pending
until direct evidence confirms them.

## Capture payment arrangements QA (PO-10281)

`Payments.feature` covers four independent interest/indexation combinations (Yes/RPI, No/CPI, Yes/Other and No/None)
and one court-to-direct arrangement journey. Each example starts a fresh browser-led draft with live mandatory-party
and Order Details setup, then saves and reopens the payment tasks to verify their actual selected controls and Provided
statuses. The arrangement journey saves/reopens court and then direct, checking the retained interest/indexation, Provided
statuses and no-write boundary after each save. Fresh direct selection remains in PaymentsAccessibility and
independent court/direct saves in ManagingPayments.cy.ts; these controlled component saves and live journeys are
separate evidence. The four fresh interest/indexation examples remain independent.
No Draft Casefile creation POST is permitted. The examples stop before submission and do not test payment collection.

Other indexation is a selection only, with no additional details input. This follows the functional write-up and
existing implementation, as agreed for PO-10281; the TDIA's conditional Other-details wording remains a documentation
follow-up. Field-level validation remains owned by the existing payment component specs.

[PaymentsAccessibility.feature](../cypress/e2e/functional/opal/features/createDraftCasefile/PaymentsAccessibility.feature)
scans both payment pages before selection, after keyboard selection and after local
save/reopen. Keyboard assertions cover radio activation, native Tab movement and primary-action activation.
These are partial accessibility results; specialist screen-reader, visible-focus and magnification checks remain
necessary for full WCAG 2.2 AA assurance.

The shared permission outline adds `interest-and-indexation` and `managing-payments`, tagged PO-10281. It retains the
live authorised-entry and denied-user preflights. Enable `release-1c-rm-create-case-files` for all test contexts and
provision the live user, Country and Maintenance Application prerequisites above. These payment scenarios do not
require Results, Major Creditors or Central Authorities. They do not replace live responses or mutate permissions.

Run nine expanded examples: five functional outcomes, two accessibility journeys and two permission routes:

```bash
TEST_URL=http://localhost:5000 TAGS='@R1CRmCreateCaseFiles and @JIRA-STORY:PO-10281 and not @skip' CYPRESS_TAGS='@R1CRmCreateCaseFiles and @JIRA-STORY:PO-10281 and not @skip' corepack yarn test:functional:serial --browser=chrome --spec 'cypress/e2e/functional/opal/features/createDraftCasefile/Payments.feature,cypress/e2e/functional/opal/features/createDraftCasefile/PaymentsAccessibility.feature,cypress/e2e/functional/opal/features/createDraftCasefile/CasefilePermissions.feature'
```

Use the configured frontend target in `TEST_URL`; localhost is the local example. Run those specs with both tag
variables set to `@R1CRmCreateCaseFiles and not @skip` to include all nineteen shared permission routes. Also run
`OrderDetails.feature`, `OrderDetailsAccessibility.feature`, `CheckCaseDetails.feature` and
`CheckCaseDetailsAccessibility.feature` for the reused prerequisite and payment-to-review integration regressions,
then the smoke suite and required local pre-flight. Preserve reports before the runner resets its output directory.

## Draft Casefile cancellation QA (PO-10284)

`CancelCaseCreation.feature` covers returning to review with the accepted draft retained, confirming cancellation
without a draft submission, starting a fresh journey and preventing browser history from recovering the discarded
case. The retained `Retain a completed draft on return and start fresh after confirmed cancellation` sequence
checks retained review before discard, then fresh entry and history. The separate rejected-dashboard-origin case
remains independent. These local draft outcomes use controlled responses; the denied-user preflight stays live.
Each positive scenario owns a complete local draft. `CancelCaseCreationAccessibility.feature` scans the
cancellation page and fresh destination; Axe provides partial accessibility evidence.

The permission scenario reuses the shared live permission preflight: first verify ACTIVE Maintenance membership,
BU 44 permission 21 and released entry with the authorised account, then authenticate the provisioned denied account
and verify ACTIVE Maintenance membership without BU 44 permission 21. Direct cancellation navigation must reach
`/access-denied` with no cancellation controls or case creation entry. `/account-created` is a setup failure requiring
the user-state diagnosis above, and a disabled release must fail the authorised entry check rather than count as
permission rejection.

Run with the enabled release and provisioned accounts described above:

```bash
TAGS='@R1CRmCreateCaseFiles and @JIRA-STORY:PO-10284 and not @skip' \
CYPRESS_TAGS='@R1CRmCreateCaseFiles and @JIRA-STORY:PO-10284 and not @skip' \
corepack yarn test:functional:serial --browser=chrome --spec 'cypress/e2e/functional/opal/features/createDraftCasefile/CancelCaseCreation.feature,cypress/e2e/functional/opal/features/createDraftCasefile/CancelCaseCreationAccessibility.feature'
```

The PO-10284 selector requires three passing examples (two functional, including live denial, plus one accessibility),
with none skipped or pending. The separate rejected-dashboard-origin functional example has PO-9818/PO-10605 tags
and is outside that selector; the complete cancellation feature pair contains four examples (three functional plus
one accessibility). A dry run checks selection and step bindings
only. Preserve and sanitise generated reports before another runner invocation resets output. Specialist follow-up
must verify native browser Leave/Cancel behaviour, full keyboard traversal, screen-reader announcements and
magnification with the same enabled release and provisioned accounts.

## PO-10628 live inputter monitoring

The [monitoring suite guide](../cypress/e2e/functional/opal/features/checkAndValidateCase/README.md#po-10628-live-inputter-monitoring)
contains the AC1–AC6 mapping, exact commands, real prerequisites and specialist checks for
`InputterCasefileMonitoring.feature` and its accessibility feature: **10 examples (7 functional + 3 accessibility),
zero skipped/pending**, with fresh scenario-owned fixtures. All three selectors must agree:
`TAGS`, `CYPRESS_TAGS` and `--env tags=@R1CRmCreateCaseFiles and @JIRA-STORY:PO-10628 and not @R1CRmAccountDetailsOff and not @skip`.

This live pack observes real list/count/detail responses without replacing them. Actual persisted lifecycle dates
anchor D+7/D+8 consultations with **AUT Date only**; ordinary timers/server/database clocks stay real. Initial
approval may already be `PUBLISHED` or still be `PUBLISHING_PENDING`. Final publication still uses bounded polling
for `PUBLISHED`, and the saved snapshot must supply every respondent/applicant/two minor-creditor account number as
exact read-only text. Native keyboard/focus checks and strict Axe remain for populated/empty tabs, published rows
and denied destinations. Full amendment resubmission and the existing two-user amendment/ownership-transfer
journeys remain in PO-10623.

The [coverage ledger](../cypress/e2e/functional/opal/features/checkAndValidateCase/README.md#agreed-live-and-controlled-coverage-allocation)
records the five intentionally retired live examples, their exact names/tags and retained assertions. Empty and
populated View all rejected entry, other-inputter amendment/return with sorting/paging and its accessibility journey
remain controlled coverage. Mounted dashboard/all-rejected specs retain rendering, navigation, native keyboard and
Axe checks; monitoring fixture/flow support retains actor validation and scanner dispatch. Maintained routing
integration defensively filters own/foreign/wrong-status rows; All rejected uses `not_submitted_by` with no date
filters. The original AC3 expectation of both own and other-inputter rows remains an unresolved acceptance mismatch.
Mounted pending coverage excludes both null-number snapshots and supplied-number snapshots while retaining published
rows; helper checks reject pending completion and incomplete account numbers. These checks do not prove real
third-inputter backend authorisation or stable-pending duration. Both live acceptance gaps remain unverified.
No new users, permission assignments, environment flags or publication holds are introduced.

The 23 October inspection of a runtime with migrations only through1.34 and no publication implementation is
historical. Use a compatible `codex/PO-10626-publication-support` build and its DB/BE dependencies locally, then
verify actual list/detail/decision permissions and ETags, testing support, create-casefile release, current
primary/checker/denied identities, reference data, ordinary publication and pending/published owner/marker cleanup.
Neither this monitoring pack nor the updated PO-10626 pack requires an observation migration or publication-evidence
route. Backend calendar semantics still require verification. The standard pack has no third-inputter or
stable-pending configuration prerequisite; their acceptance gaps are explicitly allocated in the ledger.

Fixture setup uses the actual lifecycle APIs and validates persisted status, ownership, ETags and generated
accounts. Controlled actor helpers still validate an explicitly supplied independent actor when invoked. No
ticket-specific cleanup or publication verification variables are required. The shared `afterEach` hook restores
the recorded latest submitter's session and sends an authenticated DELETE for each exact observed ID/marker.
After a successful DELETE, consecutive receipts for the same submitter use that session. A change of submitter,
a failed DELETE or a new hook invocation requires a fresh session check for the next recorded owner.
Enable existing `TESTING_SUPPORT_ENDPOINTS_ENABLED` on the compatible nonproduction
backend. Only HTTP204 clears the receipt; any other response or transport failure retains it and fails cleanup.
Empty setup fails on existing personal work without altering it.

Use the suite guide's ordinary-config discovery command with `dryRun=true` and a reachable configured URL. It
executes no browser journey or fixture mutation and provides **no live acceptance evidence**. The four controlled
specs listed there establish their mounted/helper contracts separately; preserve full names, tags, raw logs and
receipts before reports are reset. Until live execution and all applicable Definition of Done checks pass, report
**Not Agent Complete** for the original ticket. Screen-reader and magnification checks need the specialist setup
and expected results documented in the suite guide; automated Axe is partial accessibility evidence.

A historical read-only capability split found ordinary POST/list/detail/PATCH/PUT plus enabled testing support,
but only SUBMITTED cleanup on that older runtime. The updated support branch supplies eligible lifecycle and
exclusive published cleanup; verify its actual deployment before executing those fixtures. The suite's
`@PO10628SubmittedOnly` tag still selects exactly **3 enabled examples** (SUBMITTED boundary row, functional denial
and accessibility denial), within 10 overall. Use the suite guide's matching selectors after
actual authentication/reference-data/submitted-cleanup preflight. Add `dryRun=true` for discovery only and retain
the reachable URL. A three-example pass cannot complete the other 7 retained examples or the ledger's unverified
acceptance; transitioned/approval fixtures still require their own real cleanup capabilities to be verified.

## PO-10624 independent checker deletion QA

The [deletion suite guide](../cypress/e2e/functional/opal/features/checkAndValidateCase/README.md#po-10624-independent-checker-deletion)
records the runtime prerequisites and evidence contract for **nine independent examples: five functional and four
broad accessibility**. All remain enabled with scenario retries disabled. Each creates a fresh normal-API
SUBMITTED fixture using distinct ACTIVE inputter permission 21 and checker permission 22 identities in
Maintenance BU 44. Require `release-1c-rm-create-case-files`, Maintenance testing-support enablement, the actual
compiled backend revision/running services and compatible persisted deletion/list/detail/cleanup contracts.
Publication and its consumer are not deletion prerequisites.

Deletion success/retry scenarios require a backend supporting DELETED owner/marker cleanup. Every executed
example uses required automatic cleanup; failed cleanup retains the exact receipt. The five
`@PO10624SubmittedOnly` examples create only SUBMITTED records and remain a diagnostic subset.

Full live selection after runtime and cleanup preflight:

```bash
TAGS='@JIRA-STORY:PO-10624 and not @skip' CYPRESS_TAGS='@JIRA-STORY:PO-10624 and not @skip' \
yarn test:functional:leaf --browser=chrome --spec 'cypress/e2e/functional/opal/features/checkAndValidateCase/CheckerDeletesCasefile*.feature' \
--env 'tags=@JIRA-STORY:PO-10624 and not @skip'
```

Use the verified frontend `TEST_URL`. Add `and @PO10624SubmittedOnly` to **TAGS, CYPRESS_TAGS and lowercase tags**
for the five-example safe selection. For discovery only, use the same command with `--config '{"baseUrl":null}'`
and prepend `dryRun=true,omitFiltered=true,` to the `--env` value. The installed v26 preprocessor supports
`dryRun=true`; `cucumberOnlyMissingSteps` does not provide this evidence. Require full **9 (5+4)** and subset
**5 (3+2)** discovery, with no undefined/ambiguous/skipped/pending examples.

Strict shared Axe scans and native Enter/Tab cover all meaningful visited states and actual pagination pages;
scan failure must propagate. Persisted GET, provider/DOM collections and retained read-only detail remain mandatory
business outcomes. The one-shot definite failure is an HTTP 400 before provider dispatch followed by an explicit
real UI retry using the same monitor and original ETag; it does not prove uncertain-delivery recovery. The user's
explicit hard-cap decision supersedes the former **GAP008** strict 251-visible-character requirement. Native
functional/accessibility journeys attempt 251 keystrokes against `maxlength=250`, observe exactly 250 characters,
zero remaining and zero application/wire PATCH, then cancel and prove full saved-state equality. Exact `Enter reason`
validation and valid-250 deletion remain. The unchanged Angular programmatic 251-value maxLength unit test owns
`Reason must be 250 characters or fewer` validation. Do not force or seed an over-limit native value or bypass the
control. Controlled and unit evidence remain separate from final live acceptance.

Controlled support and discovery are not passing live deletion. Parent-owned evidence and the delivery report/PR
must record measured results, interruptions, unrun lifecycle examples and actual marker-owned cleanup receipts.
These reusable instructions make no live-pass claim. Draft handoff does not require publication or an approval-state
check; failed applicable checks still mean Not Agent Complete.

## PO-10623 owned rejected amendment

The `RejectedAmendment.feature` and `RejectedAmendmentAccessibility.feature` pair preserves its inherited
controlled examples and retains **10 independent live examples: five functional and five accessibility**. The
PO-10623 tag selects exactly those 10, with zero skips, pending cases or scenario retries. The five outcomes are
same-user correction/resubmission (AC1), cross-user resubmission/self-review prevention (AC1/AC3), definite failure
and explicit retry (AC2), stale conflict recovery and no-longer-Rejected denial (AC4). Every
accessibility counterpart adds AC5 and retains the same complete business outcome assertions. Foreign-BU denial
is allocated to controlled coverage below; live cross-BU acceptance remains unverified.

`RejectedCasefileAmendmentFlow` owns fixture preparation, authentication handoffs and the order of origin,
inputter In review and checker visits. Each prepare creates one fresh `IRejectedAmendmentSession`, shared with its
`RejectedCasefileJourneyActions`; no global provider or additional persistence is introduced. The explicit
`resubmit`, `retryResubmission`, `submitStaleReplacement` and `attemptDeniedEntry` verbs lead to
`assertResubmitted`, `assertStaleRecovery` or `assertDenied`. Page/network Actions retain editing, observation,
receipt decoding, aggregate/provider/DOM assertions, native departure protection and strict pre-departure scans.
Compound business `Then` clauses name identity, rejection removal and, for cross-user correction, latest-submitter
self-review prevention while invoking the full navigational outcome exactly once. Retry retains one monitor and
the original version across both explicit submissions; the definite-failure proof runs before the second submit.

Each example creates fresh data through normal POST, uses two minor creditors and unique synthetic names, and
requires an actual REJECTED prerequisite with the exact rejection marker/history. A is the immutable original
inputter (ACTIVE Maintenance BU44 permission21). Independent B rejects with actual permission22 in BU44; the
cross-user amender B also needs permission21 there. The original `owned` record and current `amender` remain
separate. Cleanup authority changes only after an independent saved GET establishes the actual latest submitter,
and the maintained cleanup receipt is persisted immediately before later outcome assertions. Do not create roles,
reuse ambient cases, relabel A, share fixtures between functional/accessibility examples, or mock live user,
reference, collection, detail or successful lifecycle responses.

The normal live selection uses the existing A/B identities and does not require a foreign-BU inputter.
The retained `RejectedCasefileFixtureActions.foreignActor()` helper still requires an explicit
`RM_TEST_ACTORS.foreignBuInputter` selection when invoked: ACTIVE permission21 in another Maintenance BU and no permission21
in BU44. Controlled specs supply synthetic membership and reject missing or incompatible identities. No new user,
permission assignment, skip or configuration flag is introduced. A global role denial does not prove this
Business Unit boundary.

The suite [foreign-BU coverage ledger](../cypress/e2e/functional/opal/features/checkAndValidateCase/README.md#foreign-bu-coverage-allocation-ledger-items-67)
records the two retired names, AC4/AC5 tags and controlled replacements. The retained fixture/Flow and frontend
permission/routing checks do not prove deployed cross-BU API authorisation; that live acceptance remains unverified.
Same-user, cross-user/latest-submitter, retry, stale and actual no-longer-Rejected live pairs remain enabled.

Before live work, verify the frontend checkout/build/process, enabled `release-1c-rm-create-case-files`, running
services and **actual compiled Maintenance backend artifact/revision**, normal POST/GET/list/detail/PUT routes,
lossless opaque ETags, real rejection/resubmission/409/permission behavior and marker-owned lifecycle cleanup.
A source checkout or ticket status does not establish these contracts. Testing support must be enabled in that
runtime. PO-10623 has no publication, publication-evidence registration, observation migration or publication
consumer dependency.

Rejected and resubmitted fixtures require lifecycle cleanup using the persisted latest submitter, including
cross-user transfer. The fixture records the independently observed actor against the original ID/marker receipt;
automatic teardown authenticates as that actor. Unknown owners, failed transitions and failed cleanup remain
explicit failures with outstanding receipts retained.

Success requires real UI PUT200, a matching complete independent GET, full aggregate preservation except respondent
forenames `Corrected`, preserved applicant/minor snapshots and null account identifiers, advanced ETag and exactly
one Resubmitted event with the actual amender/time. Both actual provider results and every DOM page must omit the
owned ID from its original Rejected collection and include it in inputter In review with corrected name/latest
actor. Require the exact owned `You have submitted {corrected respondent name}'s case for review.` banner at the
original personal `#rejected` or All rejected destination, dismissal focus and no replay. Cross-user B must be
excluded by the actual checker To review provider and every DOM page, and direct self-review must be read-only
without decision controls or PATCH. The saved aggregate remains unchanged.

Retry uses one **HTTP400 before provider dispatch**, followed by one explicit real PUT200 using the same monitor
and original ETag. This proves that definite failure boundary; it does not claim every400 is provider-generated.
Stale uses an actual competing complete PUT200 and exactly one original-version UI PUT409, then requires the shared
safe-conflict page. Recovery uses the actual Cases link, dashboard entry, In review tab and owned row to consult
the complete unchanged winning aggregate, saved presentation and history without replay. An independent inputter
provider and saved-detail consultation rechecks that winner after recovery. The no-longer-Rejected denial first
actually resubmits its own REJECTED case. The retained non-rejected live entry and controlled foreign-BU entry
expose no case/editor/task data, dispatch no POST/PUT/PATCH and retain an independently authorised unchanged saved read.

Strict `accessibilityActions.checkAccessibilityOnly()` scans use only the shared **`aria-allowed-attr`** exemption and run before departure from
every meaningful visited collection/page/sort, task/history, actual corrected respondent editor, review, definite
failure, shared conflict, Cases, recovered dashboard/tab/detail, confirmation/dismissal, In review, read-only
self-review and denial state. Material pages also assert horizontal reflow at1280 and320 CSS pixels and restore
desktop width. Keyboard paths retain native Tab and maintained native Enter on semantic focused controls; native
GOV.UK opacity-zero inputs need enabled controls and visible associated labels, not a CSS-visibility requirement. These scans and keyboard checks provide
partial WCAG2.2AA evidence. Screen-reader, zoom/magnification, focus appearance and native browser modal rendering
remain separate manual/specialist checks with the same verified services/users/cleanup setup.

Exact 10-example discovery, with no application actions or fixture creation:

```bash
TEST_URL=http://localhost:5100 \
TAGS='@R1CRmCreateCaseFiles and @JIRA-STORY:PO-10623 and not @skip' \
CYPRESS_TAGS='@R1CRmCreateCaseFiles and @JIRA-STORY:PO-10623 and not @skip' \
corepack yarn test:functional:leaf --browser=chrome \
  --spec 'cypress/e2e/functional/opal/features/createDraftCasefile/RejectedAmendment*.feature' \
  --env 'dryRun=true,omitFiltered=true,tags=@R1CRmCreateCaseFiles and @JIRA-STORY:PO-10623 and not @skip'
```

Live selection against a compatible lifecycle/cleanup backend:

```bash
TEST_URL=http://localhost:5100 \
TAGS='@R1CRmCreateCaseFiles and @JIRA-STORY:PO-10623 and not @skip' \
CYPRESS_TAGS='@R1CRmCreateCaseFiles and @JIRA-STORY:PO-10623 and not @skip' \
corepack yarn test:functional:leaf --browser=chrome \
  --spec 'cypress/e2e/functional/opal/features/createDraftCasefile/RejectedAmendment*.feature' \
  --env 'dryRun=false,omitFiltered=true,tags=@R1CRmCreateCaseFiles and @JIRA-STORY:PO-10623 and not @skip'
```

Configure existing provisioned actor addresses in the runner and enable the backend testing-support endpoints.
Retain exact commands,
compiled revisions, selected counts, runtime prerequisites, actual failures, cleanup outcomes and safe marker/ID-only evidence.
Never store names, case bodies, cookies, credentials or tokens in evidence. Controlled orchestration verification:

```bash
corepack yarn test:component:leaf --browser=chrome \
  --spec 'cypress/component/checkAndValidateCase/rejected-casefile-journey-support.cy.ts,cypress/component/checkAndValidateCase/rejected-casefile-support.cy.ts'
```

The journey helper includes behavioural regressions requiring successful PUT observation, independent GET,
persisted observed cleanup actor, receipt decoding, inputter saved detail and checker self-review exclusion in that
order. Its retry regression checks the unchanged authoritative original and definite-failure proof before the
second native activation. These helper results count separately from actual routed application browser results.
Discovery proves selection/bindings only. Controlled support proves scanner/keyboard/reflow/orchestration failure
sensitivity against synthetic boundaries. Neither is passing live acceptance or proof of deployed permissions,
cleanup compatibility or complete WCAG conformance. Run the preserved inherited caller regression separately.
