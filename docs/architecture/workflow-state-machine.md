# Workflow state and recovery

The dashboard reads GET /api/github/workflows. PostgreSQL is the source of truth. There is no second writable status column to synchronize. The API checks the signed-in user and current installation access, filters saved selections by repository ID and commit, and reads the newest 20 audits across these selections. A supported finding starts its own path. The response omits targets, source, tokens, session digests and raw output.

| Current evidence | Next view | Status |
| --- | --- | --- |
| Audit, regression or experiment record waiting for a worker | Audit or tests | Queued |
| Claimed job, active agent or pending publication | Current operation | Running |
| Supported finding, hypothesis, proposed change, applied edit or passed checks | Investigation, optimization, tests or comparison | Awaiting approval |
| Verified improvement | Review diff and evidence before authorizing both writes | Awaiting approval |
| No supported finding, neutral, noisy or regressed result | Evidence with publishing blocked | Completed for that stage |
| Persisted PR URL | Draft details | Completed |
| Failed attempt or expired deadline | Reopen that stage to inspect and retry | Failed |
| Queued job cancelled or applied edit rolled back | Review before starting another attempt | Cancelled |

Completed describes the displayed stage. Only the publication endpoint can authorize a push. It independently checks the latest regression suite, artifacts, measurements, current GitHub access and consent digest. Selecting another experiment in history never authorizes that experiment. AI and GitHub actions always require human interaction.

## Retry rules

- POST /api/github/cancel accepts a repository ID, kind and job ID. A conditional update requires a matching owner, pinned commit and pending state. It clears the stored session reference. A worker that subsequently receives the queue entry cannot claim it. Running jobs cannot be cancelled from this control.
- A new audit needs an approved target or repository build. Active-job uniqueness and hourly limits prevent concurrent duplicate work. A fresh audit after completion is a new measurement.
- The agents reuse persisted output and reserve active work by finding. A rolled-back patch must be reapplied, advancing the revision and invalidating previous checks.
- Regression jobs use the current suite and revision. Experiment submissions supply the previous experiment ID. Reload before retrying unknown results. Deadlines are 15 minutes for audits, four for agents, 20 for tests, 45 for comparisons and five for draft reservations.
- Publication uses one reservation per patch. See [recovery](../integrations/pull-request-workflow.md). An ambiguous external write requires inspection. There is no autonomous merge.
- The browser refreshes active rows every 12 seconds while the list is open. Access loss removes inaccessible rows. Service failure displays an error and a manual refresh. Timeout detection on the overview is a read-time projection. Stage handlers enforce expiry and reclaim stale work.

## Scope

The list is a recent activity view. Older records stay in PostgreSQL. This is a human-driven sequence with independent queue jobs. The browser does not automatically spend credits, start another comparison or submit an approval after a reload. A deployed URL may serve a different build than the selected commit. Benchmarks use the isolated homepage built from the commit and candidate, never a comparison of unrelated production and local measurements.
