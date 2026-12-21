# Runtime boundaries

The Next.js App Router server renders a status page on every request. It queries Express over HTTP with a four-second deadline. No browser credentials or cross-origin access are needed.

| Endpoint | Meaning |
| --- | --- |
| Web GET /health | Web route can respond |
| API GET /health | Express can respond |
| API GET /ready | Prisma SELECT 1 and a BullMQ queue read both succeeded within three seconds |

Health responses contain service and status. Dependency failure returns HTTP 503 with unavailable. Readiness does not establish worker availability. The service test separately submits a ping to perfpilot-health and awaits the worker result via QueueEvents.

PostgreSQL and Redis use separate local volumes. The API and worker import server settings and structured logging from packages/config. All three apps consume packages/shared. Future audit jobs require separate queues and isolated execution. See [decisions](decisions.md).
