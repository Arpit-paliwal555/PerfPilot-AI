# Runtime boundaries

Next.js App Router serves the landing page at `/`, the sign-in screen at `/auth` and the workspace at `/dashboard`. Overview and Settings query Express on the server with a four-second deadline per check. No browser credentials or cross-origin access are needed.

## Dashboard

The dashboard layout shares desktop navigation and a keyboard-accessible mobile dialog. Its child routes are repositories, repository, audit, analysis, optimization, tests, pull-request and settings. Public routes do not authorize access to private data. Sign-in is disabled when the GitHub App is unconfigured.

## GitHub onboarding

The web route allows only session, start, logout, disconnect and repository requests under /api/github. It targets a fixed server-configured API origin, forwards the opaque session cookie and preserves the browser Origin on writes. Express checks the configured web origin. The callback goes directly to Express. A ten-minute, single-use state bound to an HttpOnly cookie and PKCE ties the authorization response to the initiating browser. [PostgreSQL](database.md) stores encrypted user tokens for short-lived sessions.

The API pages through the user's installations and authorized repositories. It filters by app ID, suspension, read permission, account ID and owner or administrator control. Selection repeats discovery, verifies the repository and current app installation, issues a single-repository Contents read token, resolves the default branch SHA and reads a bounded root manifest and up to three entry files at that SHA. Browser input supplies only stable repository, installation and owner IDs. Discovery has a 20-page limit per listing and fails closed on excessive results. Private data is returned only after a fresh access check.

PostgreSQL holds GitHub user, installation and repository identities, a unique per-user repository selection and webhook delivery IDs. A signed raw JSON webhook invalidates affected selections or sessions on removal, suspension, transfer, deletion or revocation. Delivery deduplication and database changes share one transaction. Installation tokens, encryption keys and repository source stay out of the database. See [setup](../development/github-app.md).

Server components render the page structure. Client components handle navigation, theme persistence in localStorage and Recharts history filters. A local shadcn/ui button uses Radix Slot for links. Shared TypeScript contracts describe repository cards, audit samples and optimization reviews. No production fixtures are supplied. History takes oldest-first samples and renders a score trend only with two or more measurements. Missing INP is distinct from zero. The code review panel renders patches as escaped text.

## Service checks

| Endpoint | Meaning |
| --- | --- |
| Web GET /health | Web route can respond |
| API GET /health | Express can respond |
| API GET /ready | Prisma SELECT 1 and a BullMQ queue read both succeeded within three seconds |

Health responses contain service and status. Dependency failure returns HTTP 503 with unavailable. Readiness does not establish worker availability. The service test separately submits a ping to perfpilot-health and awaits the worker result via QueueEvents.

The dashboard accepts only matching API response pairs. HTTP 200 with `ok` means Online and HTTP 503 with `unavailable` means Unavailable. A timeout, redirect, malformed response or service mismatch yields Unknown. A failed combined readiness probe cannot identify which dependency failed.

PostgreSQL and Redis use separate local volumes. The API and worker import server settings and structured logging from packages/config. All three apps consume packages/shared. The [audit engine](audit-engine.md) uses a separate BullMQ queue and an isolated Chromium runner. See [decisions](decisions.md).

## Phase 5

An authenticated investigation request reads encrypted evidence and commit-pinned GitHub files. The API performs bounded, read-only retrieval. A single-turn [agent](../ai/root-cause-agent.md) receives selected data and returns a constrained hypothesis. Only validated output is saved. The Next.js analysis page separates observations, hypotheses and actions.

## Phase 6

The [patch workflow](patch-workflow.md) connects a successful investigation to consent-based planning, validated review and a private sparse working tree. The web client receives a PatchReview and sends versioned commands. Only the server reads the complete source. No new GitHub scopes or database migrations are required.

## Phase 7 and 7B

The [regression workflow](regression.md) uses TestRun, the existing queue, signed worker checks and a separate Playwright image. An applied patch revision is eligible for performance verification only after all twelve checks pass. The [controlled exercise](../testing/regression.md) can be run without AI access.

## Performance experiments

The [comparison worker](performance-validation.md) measures the exact static outputs of isolated checks. PostgreSQL retains attempt history and encrypted Lighthouse reports. The dashboard receives summaries only.


## Phase 9 draft publication

The [publication service](../integrations/pull-request-workflow.md) uses the latest passing experiment, an encrypted patch and live GitHub authorization. A database reservation and a create-only branch support retries across API interruptions.

## Workflow integration

The [state machine](workflow-state-machine.md) projects persisted operation records into resumable dashboard links. Publishing independently revalidates evidence and authorization.
