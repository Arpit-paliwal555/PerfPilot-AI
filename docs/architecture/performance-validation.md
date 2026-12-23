# Before-and-after validation

From an applied optimization choose **Test this revision**, complete [isolated verification](test-execution.md), then choose **Run comparison**. Apply migration 202612230003_experiments with `npm run migrate` and regenerate the Prisma client. Use the same API and worker configuration, AUDIT_KEY and both provisioned Docker images. The sample at /dashboard/tests/sample requires no credentials. It presents a checked-in, sanitized measurement of the controlled React fixture only.

## Request and authorization

GET /api/github/tests returns the current gate and the latest twenty experiments for this patch, including older revisions. POST uses the existing same-origin and session checks. Include the finding ID, patch ID and applied revision. Omitting previousExperiment requests the test suite. Including the latest experiment ID or null for a first attempt requests a comparison. A serializable transaction checks ownership, the revision and the previous attempt. Retries with an outdated previous ID cannot enqueue duplicate work. Limit work to one active comparison per user and three attempts per hour.

The queue carries only the verification ID. A worker atomically claims the pending row and uses a separate signed purpose for experiment snapshot and authorization requests. The API verifies live repository access, the original session and current applied revision. It reverses the authenticated overlay and compares the restored bytes against the pinned GitHub snapshot. A rollback, logout or revoked access blocks subsequent checks. A pending or running attempt older than 45 minutes is marked failed on history access.

## Measurement and storage

Each experiment reruns the twelve checks on the pinned baseline and single-file candidate. Retain both static build outputs in worker memory. Only the exact outputs tested in Playwright are supplied to fresh network-disabled Lighthouse containers. The worker runs the [paired protocol](../testing/benchmark-methodology.md) serially and rechecks access before each measurement and before publishing the result.

VerificationRun records lifecycle, revision, median scores, sanitized summary and encrypted logs. The session digest is cleared on terminal transitions. Each raw Lighthouse result goes to a separate ExperimentArtifact before parsing. AES-GCM binds it to verification ID, run ordinal and variant. The database enforces a unique ordinal per attempt. Artifacts cascade with the run. Browser DTOs omit raw reports, private URLs, tokens and source. Back up the database and AUDIT_KEY separately.

A completed job can be inconclusive or show a regression. Only the summary conclusion describes performance. An interruption can leave partial artifacts with no summary. Failed attempts and their saved report counts remain in history, including after retry or rollback while repository access remains valid. The comparison grants no publishing rights.
