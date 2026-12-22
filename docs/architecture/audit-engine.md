# Lighthouse audit engine

Phase 4 measures an approved deployed page. A selected commit identifies the repository context. PerfPilot does not establish which commit the deployment serves or execute a checkout.

## Enable the engine

1. Configure [GitHub onboarding](../integrations/github.md), Docker Linux containers, PostgreSQL and Redis. Run `npm run migrate`, `npm run audit:image` and `npm run build` at the root.
2. In the ignored server environment set AUDIT_KEY to an independent 32-byte random key encoded as 64 hex characters. Back it up separately. Losing or replacing it makes old artifacts unreadable. Set AUDIT_TARGETS to comma-separated exact mappings such as `123=https://app.example.com/,123=https://app.example.com/pricing`. Use numeric GitHub repository IDs. Obtain permission for the application and verify its association with the repository before adding a mapping. Approve only dedicated public hosts whose full origin is safe to browse.
3. Restart API and worker together on the same host with identical policy, key, API_PORT and WEB_ORIGIN. For local development use `npm run dev`. The worker contacts the API over loopback. Only the worker needs Docker access. Keep the Docker daemon isolated from untrusted users and use a dedicated runner machine.
4. Open Repositories, choose **Audit performance**, enter the exact URL including any trailing slash, and start the audit. Without approval requests fail closed.

## Lifecycle

POST /api/github/audits accepts repositoryId and target. GET /api/github/audits?repositoryId=123 filters the latest 20 runs for this user and selected commit to the most recently requested target. The browser proxy forwards the opaque cookie. Express checks origin on writes and verifies current GitHub access and the saved selection. The API stores a pending row before enqueueing its ID. One active run per user is enforced by a partial unique index. The API also limits requests to ten runs per user per hour.

The BullMQ worker atomically claims a pending ID once. The API checks the target policy and rechecks the session after live repository discovery on signed internal POST /api/github/audit-check before measurement and before saving. The API clears the session digest on terminal transitions. Queue errors, authorization loss, invalid reports and browser failures produce sanitized failure states. Jobs older than two minutes fail at claim. Reading or submitting audits expires active rows older than five minutes, including orphaned requests. Polling stops at a terminal state.

## Network and artifact boundaries

The runner is a non-root, read-only Docker container with no external network, no host mounts, no capabilities, no Docker socket and no injected credentials. Chromium uses --no-sandbox inside this boundary. Deploy it on disposable isolated infrastructure. Docker limits CPU, memory, process count and temporary storage. The runner has an 80-second deadline and the worker enforces 95 seconds. Only a fixed image and arguments are launched, with JSON input on stdin.

Production URLs require canonical HTTPS without credentials, query, fragment or custom port. Both processes check approval and resolve A records. The worker rejects nonpublic and metadata addresses and pins one public IPv4 address. The host relay accepts bounded streams only to that IP on TCP 443. Chrome validates the original TLS hostname. The runner cannot choose a destination IP. The host resolver maps only the approved hostname to the relay. Other origins, including third-party CDNs, are unavailable. This can materially change scores. The first Document request must match the target and return a 2xx response. The final displayed URL must match the requested URL. All five timing and layout audits must report numeric results without errors. The reserved sample URL maps exclusively to a bundled page inside the container and opens no host sockets.

The worker stores score, lab metrics, supported failing checks and the raw Lighthouse result together. The gzip-compressed JSON is encrypted using AES-256-GCM with the audit ID as authenticated data. Only the summary is available to the browser. Restrict database backups and define retention before production. Never publish raw reports, which can include screenshots and sensitive URLs. See [audit tests](../testing/audit-tests.md).
