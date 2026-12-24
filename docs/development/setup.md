# Local development

The Playwright server deliberately uses an unreachable API origin to test offline behavior at 320, 375, 768 and 1440 pixels. Run npm run test:services against the development API and worker for the live dependency check.

Open / for the landing page and /dashboard for the workspace. Check service availability under Settings. Run npm run migrate after starting Compose. [GitHub App configuration](github-app.md) is optional for local dashboard work. Theme preferences persist in the current browser when storage is enabled.

For browser tests, run npm run build first. Install Chromium with `npx playwright install chromium` or set `$env:BROWSER_CHANNEL = 'chrome'` in PowerShell for installed Chrome. Run `npm run test:browser` from the root. Playwright starts the built web app on loopback port 3100. Navigation tests work without the API. Start the API and Compose services separately for live readiness.

Follow the root README from a clean checkout. Preserve an existing .env. npm ci compiles libraries and generates Prisma Client. Network access is needed for packages and Prisma engines. No API keys are required.

Use the full development install. The root prepare script needs TypeScript and the Prisma CLI. Keep npm lifecycle scripts enabled for Prisma engines, the client, esbuild and native dependency setup. A production-only install cannot build this workspace.

Compose binds PostgreSQL 15432 and Redis 16379 to loopback with local development defaults. Never reuse these settings in production. Change the Compose credentials and DATABASE_URL together. Use npm run services -- logs for diagnostics and npm run services -- down to stop while retaining data.

npm run dev watches libraries and starts all three applications. API and worker load the root .env. Next.js reads apps/web/.env.local or inherited environment variables. If changing API_PORT, set API_URL in apps/web/.env.local to the corresponding HTTP origin. Restart after configuration changes.

The API requires a PostgreSQL DATABASE_URL with host and database name. API_PORT and REDIS_PORT must be integers from 1 through 65535. Supply REDIS_HOST as a host without a scheme or port. Omit REDIS_PASSWORD for local Compose. The status page accepts an HTTP or HTTPS API_URL origin without credentials, path, query or fragment. Keep secrets in ignored files. The example database password is public and for local development only.

Run npm run lint, npm run typecheck, npm test and npm run build with dev stopped. Run npm run generate after Prisma schema changes. Production start scripts expect environment variables supplied by the host. See [testing](../testing/README.md).

## Lighthouse

Follow the [audit engine setup](../architecture/audit-engine.md) for Docker images and AUDIT_KEY. Provision the worker once with `npm run audit:image` and allow outbound access to registry.npmjs.org from the worker. Repository builds need neither AUDIT_TARGETS nor OpenAI. Only deployed-site audits require URL approval. The [bundled sample](../testing/audit-tests.md) can be verified without real GitHub credentials.

## Optional investigations

Apply migrations and configure OPENAI_API_KEY on the API server. Keep GitHub and audit configuration active. See [setup and consent](../ai/root-cause-agent.md) and [local tests](../testing/ai-evaluations.md).

## Patch proposals

Use the same API keys and migrations as investigations. Run npm ci after updating to register TypeScript as an API runtime parser. From a cited analysis select Review optimization, authorize model use and generate a proposal. Check [eligibility and risks](../ai/optimization-agent.md). Never grant GitHub write scopes for this workflow.

## Regression runner

After npm ci and npm run audit:image, provision the local Playwright image with npm run regression:image. Use Linux containers and a dedicated worker with registry access. See [supported Node tests and offline fixtures](../testing/regression.md). Keep the API, worker and shared package builds in sync. No additional credentials are required.

## Phase 7B verification

Use the [current fixture setup](../testing/regression-tests.md) and [sandbox requirements](../security/sandboxing.md). The worker and API must both use regression-v2. Recheck previously applied revisions after upgrading. No database migration is required.

## Performance comparisons

Run `npm run generate` and `npm run migrate` with PostgreSQL available before restarting the API and worker. Use the verification and Lighthouse images described in the [benchmark procedure](../testing/benchmark-methodology.md). Run `npm run test:experiment` on an idle host. The static /dashboard/tests/sample snapshot stays fixed across local reruns.


## Phase 9 draft publication

For optional draft publishing, follow the [migration, GitHub permission and approval steps](../integrations/pull-request-workflow.md). Leave GITHUB_DRAFTS unset for ordinary read-only use.

## Workflow checks

Run [the end-to-end checks](../testing/end-to-end.md) after building the sandbox images. The standalone Next.js fixture pins its own type dependencies for offline compilation.
