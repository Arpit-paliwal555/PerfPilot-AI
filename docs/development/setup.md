# Local development

Follow the root README from a clean checkout. Preserve an existing .env. npm ci compiles libraries and generates Prisma Client. Network access is needed for packages and Prisma engines. No API keys are required.

Compose binds PostgreSQL 15432 and Redis 16379 to loopback with local development defaults. Never reuse these settings in production. Change the Compose credentials and DATABASE_URL together. Use npm run services -- logs for diagnostics and npm run services -- down to stop while retaining data.

npm run dev watches libraries and starts all three applications. API and worker load the root .env. Next.js reads apps/web/.env.local or inherited environment variables. If changing API_PORT, set API_URL in apps/web/.env.local to the corresponding HTTP origin. Restart after configuration changes.

Run npm run lint, npm run typecheck, npm test and npm run build with dev stopped. Run npm run generate after Prisma schema changes. Production start scripts expect environment variables supplied by the host. See [testing](../testing/README.md).
