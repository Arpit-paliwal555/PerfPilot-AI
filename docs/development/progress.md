# Foundation verification · 2026-12-22

Verified locally on Windows with Node 22.17.1, npm 10.9.2 and Docker Compose 5.8.1.

- Installed dependencies with npm install --ignore-scripts and ran npm run prepare explicitly. Prisma Client 6.19.3 generated. ESLint 9 is deprecated and retained for eslint-plugin-react 7.37.5 peer compatibility.
- npm run lint, npm run typecheck and npm run build passed. npm test passed five tests covering web health, port validation, worker dispatch and two API dependency states.
- Docker Desktop initially stopped. Started it and moved host bindings to PostgreSQL 15432 and Redis 16379 after a conflict on 6379. Both Compose health checks passed.
- Launched built apps temporarily using .env.example. GET /health and /ready on API port 4000 and GET /health and / on web port 3100 returned 200. The page rendered three online statuses. Ran tests/services.ts with Node and tsx. The real database and Redis readiness check and worker ping passed.
- GitHub Actions has not run remotely. GitHub and OpenAI integrations are deferred. No target application was audited.

Reference material consulted includes [Next.js installation](https://nextjs.org/docs/app/getting-started/installation), [Tailwind with Next.js](https://tailwindcss.com/docs/installation/framework-guides/nextjs) and [BullMQ workers](https://docs.bullmq.io/guide/workers).
