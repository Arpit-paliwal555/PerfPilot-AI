# End-to-end workflow validation

## Operator walkthrough

1. Follow [setup](../development/setup.md), start PostgreSQL, Redis, the API, worker and dashboard, and build the sandbox images. Configure the GitHub App, encryption keys and approved HTTPS target. Keep publication disabled until an authorized write test. Use only a repository you control.
2. Sign in, select a repository and confirm the pinned revision. Choose **Audit performance**, then **Deployed website**. Submit the approved URL. Verify that the lab measurements and finding IDs survive reload. **Build from GitHub** is a separate offline mode.
3. Investigate a supported finding with consent. Check that its citations match the selected revision. Stop if the report is audit-only. Choose **Review optimization**, approve the model request, inspect the edit and apply in isolation.
4. Choose **Test this revision**, run regression checks, then run the comparison. Check all twelve outcomes, six individual measurements, medians and spread. Navigate away and resume through **Recent workflows**. A neutral, inconclusive or worse comparison cannot authorize a draft.
5. Only for a verified improvement, follow the [approved publication procedure](../integrations/pull-request-workflow.md). Inspect the exact diff, base, risks and evidence before approving both writes. Confirm one draft, no changes to the default branch and the saved URL after refresh.

## Repeatable coverage

| Command | Boundary exercised |
| --- | --- |
| `npm test` | Agent schemas, authorization, patch conflicts, classifications, GitHub response handling |
| `npm run test:services` | Live database and queue probe. Controlled onboarding exercises failed optimization, access denial, queued cancellation, retry, neutral measurements, failed publication and duplicate suppression |
| `npm run test:browser -- --workers=1` | Playwright navigation, approval and reload with intercepted API fixtures. The journey starts with a signed-in fixture session |
| `npm run test:audit` | Real browser, Next.js proxy, API, database, queue and Lighthouse against the controlled URL sample. GitHub identity is injected |
| `npm run test:regression` | Positive React build, intentionally broken build and failed keyboard interaction in Docker |
| `npm run test:experiment` | React paired measurement with a controlled edit |
| `npm run test:next` | Local Next.js static export in tests/fixtures/next-workflow, paired checks and measurements for an async widget priority edit |

Run benchmarks separately from other heavy work. Use the Chrome channel when the bundled browser is unavailable. The Next.js sample has an independent npm lockfile. It uses a constructed finding and optimizer response. Its isolation checks require the Docker runner. Never install or run repository scripts on the API host. Per-run encrypted evidence stays under ignored `.audit-evidence/`.

## Acceptance boundary

Fixture success cannot establish an actual improvement, a live provider login or an authorized production write. Live acceptance requires one connected Next.js repository and matching approved deployment, funded model requests, a genuine verified improvement, App write permissions and explicit approval for that specific branch and draft. The earlier documentation-only GitHub test does not satisfy this gate.

## Phase 10 validation, 2026-12-24

Local lint, type checking, production build, 60 unit tests, 13 Chrome tests with one worker, service checks and the isolated regression controls passed. The URL audit returned Lighthouse 13.9.1 score 83 and zero supported findings. The overview reopened that audit after navigation. Authorization loss hid its workflow. The successful browser path used intercepted operations, including provider responses.

The Next.js sample initially failed because its lockfile contained an extraneous workspace entry, then the offline build attempted to install missing Node types. Removed the workspace entry and pinned @types/node 22.20.8 in the standalone fixture. Run a2e31699-9896-4111-9989-7b54ec75b69d passed twelve checks and produced six encrypted Lighthouse reports. Baseline and modified medians follow.

| Metric | Original | Modified |
| --- | ---: | ---: |
| Performance | 78 | 76 |
| LCP (ms) | 794.17 | 1337.78 |
| FCP (ms) | 794.17 | 1337.78 |
| TBT (ms) | 1001.5 | 1237 |
| CLS | 0 | 0 |
| Speed Index (ms) | 1164.50 | 1880.29 |

Inconclusive. Candidate TBT range was 2161.5 ms. The URL integration check overlapped part of this run. No benefit or statistical significance is claimed. The local database had no selected Next.js repository and no verified improvement. Draft publishing was disabled. A model key was configured, but live credit availability was unverified.

The React benchmark 2b011fc9-1b78-4ae2-9130-4e77a14da370 passed twelve checks and produced six reports. Median score moved from 79 to 80. Variation in score, TBT and Speed Index made this inconclusive.
