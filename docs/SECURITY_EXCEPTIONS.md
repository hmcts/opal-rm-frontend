# Security exceptions

Record approved temporary dependency security exceptions here. Follow the
[dependency security process](DEPENDENCY_SECURITY.md) for investigation, remediation and approval.
Use current audit results and authorised security-alert tracking for the full set of remaining findings.

Keep public entries to published advisory links, affected packages, brief rationale and approval metadata.
Keep sensitive deployment assessments, internal infrastructure details and raw evidence in access-controlled tracking.
An entry records temporary acceptance; remediation remains required.

## Review and expiry

The owner should begin reassessment by the review/expiry date, and earlier when an affected dependency,
its path, the exposure or an available supported fix changes. On reaching the date, rerun the remediation
workflow instead of carrying the acceptance forward unchanged:

1. Read the advisory and capture fresh production and complete dependency audits using the declared toolchain.
   Check current supported fixes in the dependencies that own each affected path.
2. Use `opal-ui-dependency-security` in remediation mode, when available, to attempt supported fixes and
   verify the result. If the skill is unavailable, follow the linked dependency security process directly.
   Keep local plans and evidence in the repository's ignored locations.
3. Remove resolved entries and their matching baseline records only after the audits and affected integration
   checks confirm remediation. If a fix remains blocked, record the current reason and seek fresh approval
   with an owner and a new review/expiry date before extending the exception.

An expired entry is no longer a current approval. Do not silently move its date or regenerate the baseline
to extend acceptance. The audit baseline does not enforce dates automatically; a passing check does not renew
an expired exception. Record reassessment evidence and any new decision in the tracking item.

Suggested agent prompt:

> Use opal-ui-dependency-security in remediation mode for the due entries in docs/SECURITY_EXCEPTIONS.md.
> Follow docs/DEPENDENCY_SECURITY.md. Capture fresh production and complete dependency audits, check
> current supported parent releases, apply supported fixes and verify every affected dependency path.
> Remove verified resolved exceptions and matching baseline entries. Seek fresh approval for anything
> that remains blocked; do not automatically extend dates or accept new findings.
> If the skill is unavailable, follow the dependency security process directly.

## Recorded exceptions

### CVE-2026-128080: OpenTelemetry HTTP instrumentation

| Field               | Record                                                                                                                                                                             |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Advisory            | [GHSA-3v2p-hm54-8qcq / CVE-2026-128080](https://github.com/advisories/GHSA-3v2p-hm54-8qcq), npm advisory `1246705` (moderate).                                                     |
| Package and scope   | `@opentelemetry/instrumentation-http@0.221.0` in RM's production Application Insights integration.                                                                                 |
| Exposure            | The affected instrumentation can include sensitive inbound query values in server spans.                                                                                           |
| Mitigation          | Shared library `0.0.49` omits `url.query` before creating inbound spans.                                                                                                           |
| Reason              | The first patched version is `0.222.0`. The installed Azure Monitor SDK requires `^0.221.0`, which excludes the fix.                                                               |
| Owner and approver  | [@iamfrankiemoran](https://github.com/iamfrankiemoran)                                                                                                                             |
| Approved            | 4 December 2026                                                                                                                                                                    |
| Review and expiry   | **4 January 2027**, with earlier review when Renovate proposes a compatible update.                                                                                                |
| Tracking / evidence | [RM upgrade PR #550](https://github.com/hmcts/opal-rm-frontend/pull/550) and [shared-library mitigation PR #476](https://github.com/hmcts/opal-frontend-common-node-lib/pull/476). |

The affected path runs from `@hmcts/opal-frontend-common-node@0.0.49` through `applicationinsights@3.17.1`
and `@azure/monitor-opentelemetry@1.21.0` to `@opentelemetry/instrumentation-http@0.221.0`.

Remove this entry and its audit baseline record once a compatible update resolves the affected path to
`0.222.0` or later and fresh audits confirm the advisory is gone.
