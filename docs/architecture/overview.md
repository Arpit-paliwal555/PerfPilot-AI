# Runtime boundaries

Next.js App Router serves the landing page at `/`, the sign-in screen at `/auth` and the workspace at `/dashboard`. Overview and Settings query Express on the server with a four-second deadline per check. No browser credentials or cross-origin access are needed.

## Dashboard

The dashboard layout shares desktop navigation and a keyboard-accessible mobile dialog. Its child routes are repositories, repository, audit, analysis, optimization, tests, pull-request and settings. These public routes do not authorize access to private data. Sign-in is disabled until GitHub authentication exists.

Server components render the page structure. Client components handle navigation, theme persistence in localStorage and Recharts history filters. A local shadcn/ui button uses Radix Slot for links. Shared TypeScript contracts describe repository cards, audit samples and optimization reviews. No production fixtures are supplied. History takes oldest-first samples and renders a score trend only with two or more measurements. Missing INP is distinct from zero. The code review panel renders patches as escaped text.

## Service checks

| Endpoint | Meaning |
| --- | --- |
| Web GET /health | Web route can respond |
| API GET /health | Express can respond |
| API GET /ready | Prisma SELECT 1 and a BullMQ queue read both succeeded within three seconds |

Health responses contain service and status. Dependency failure returns HTTP 503 with unavailable. Readiness does not establish worker availability. The service test separately submits a ping to perfpilot-health and awaits the worker result via QueueEvents.

The dashboard accepts only matching API response pairs. HTTP 200 with `ok` means Online and HTTP 503 with `unavailable` means Unavailable. A timeout, redirect, malformed response or service mismatch yields Unknown. A failed combined readiness probe cannot identify which dependency failed.

PostgreSQL and Redis use separate local volumes. The API and worker import server settings and structured logging from packages/config. All three apps consume packages/shared. Future audit jobs require separate queues and isolated execution. See [decisions](decisions.md).
