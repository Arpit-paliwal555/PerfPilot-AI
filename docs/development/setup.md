# Local development

Follow the root README from a clean checkout. Preserve an existing .env. npm ci compiles libraries and generates Prisma Client. Network access is needed for packages and Prisma engines. No API keys are required.

Use the full development install. The root prepare script needs TypeScript and the Prisma CLI. Keep npm lifecycle scripts enabled for Prisma engines, the client, esbuild and native dependency setup. A production-only install cannot build this workspace.

Compose binds PostgreSQL 15432 and Redis 16379 to loopback with local development defaults. Never reuse these settings in production. Change the Compose credentials and DATABASE_URL together. Use npm run services -- logs for diagnostics and npm run services -- down to stop while retaining data.

npm run dev watches libraries and starts all three applications. API and worker load the root .env. Next.js reads apps/web/.env.local or inherited environment variables. If changing API_PORT, set API_URL in apps/web/.env.local to the corresponding HTTP origin. Restart after configuration changes.

The API requires a PostgreSQL DATABASE_URL with host and database name. API_PORT and REDIS_PORT must be integers from 1 through 65535. Supply REDIS_HOST as a host without a scheme or port. Omit REDIS_PASSWORD for local Compose. The status page accepts an HTTP or HTTPS API_URL origin without credentials, path, query or fragment. Keep secrets in ignored files. The example database password is public and for local development only.

Run npm run lint, npm run typecheck, npm test and npm run build with dev stopped. Run npm run generate after Prisma schema changes. Production start scripts expect environment variables supplied by the host. See [testing](../testing/README.md).
