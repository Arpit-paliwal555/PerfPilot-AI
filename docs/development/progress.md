# Development progress · 2026-12-22

## Phase 2B onboarding

- Published the dashboard milestone 8d633c0 to main and verified its [Foundation workflow](https://github.com/Arpit-paliwal555/PerfPilot-AI/actions/runs/51089729121) succeeded.
- Added GitHub App OAuth with state, PKCE, session cookies, read-only discovery, scoped installation tokens, manifest checks, signed webhook handling and repository selection. The migration applied to an empty development database. Repeat deployment had no pending changes and Prisma reported an up-to-date schema.
- Lint, type checking, all workspace builds and 20/20 automated tests passed. Service checks passed for real PostgreSQL, Redis, the worker ping and isolated onboarding records. Full and production-only npm audits reported no findings.
- All six Chrome tests passed after scoping the alert assertion to the main content. Four cases covered the existing responsive layout and two used fixture sessions for selection, revision display, unsupported projects and revoked access.
- The local API returned configured=false because GitHub App credentials were absent. The GitHub exchange, access checks and webhook cases used fixtures. Live consent, source retrieval and delivery from GitHub require [setup and acceptance](github-app.md). No production deployment or performance audit was performed.

## Phase 2 stabilization

- A clean npm ci installed the new tree. Both full and production-only audits went from the previously identified dependency chains to zero current findings. See the [advisory and compatibility record](../security/dependency-audit.md). Prisma configuration loading, schema validation and client generation succeeded.
- npm run lint, npm run typecheck, npm test (14/14) and npm run build passed. npm run test:services confirmed PostgreSQL readiness and a completed BullMQ 6 job using Redis. The probe moved to apps/api/tests/services.ts so it resolves the API's installed BullMQ package.
- The first expanded Chrome run failed at every width. A targeted rerun traced a console error to the missing favicon (HTTP 404). Added the existing brand mark as the Next.js app icon and rebuilt. npm run test:browser then passed 4/4 at 320, 375, 768 and 1440 pixels with console checks enabled. Coverage includes keyboard navigation, focus restoration on mobile, theme persistence, unavailable API, empty repositories and horizontal overflow.
- All six requested local commands ran. Remote GitHub Actions remains unverified. GitHub App authentication, business migrations and repository workflows have no live acceptance tests yet. The [Phase 2B permission plan](../../PLANS.md#phase-2b-permission-plan) is ready for implementation.

## Phase 2 dashboard review of 3fb2069

- Verified the eleven public routes against the dashboard scope. GitHub authentication, authorization, migrations, ownership checks, discovery, framework detection and repository selection remain pending. Repository and patch components use test fixtures only. No live audit history exists.
- Fixed inconsistent theme feedback between the header and Settings and matched the Settings button's accessible name to its label. Health checks now distinguish an explicit 503 from unconfirmed results.
- npm run lint, npm run typecheck and npm run build passed. npm test passed 14/14, including response validation, timeout, redirect policy and escaped diff checks. npm run test:services passed against local PostgreSQL, Redis and the BullMQ worker.
- npm run test:browser passed 2/2 in Chrome at 375px and 1440px with the API running. Both tests exercised the two theme controls and reload persistence. Temporary processes were stopped after the tests.
- No existing local suite was blocked. Authorization, migration and end-to-end audit tests do not yet exist because those workflows are pending. Remote CI was not verified.
- npm audit reported four high entries through Prisma and two moderate entries through BullMQ. npm proposed major upgrades. Assess compatibility and rerun the integration suite before adopting them. The scan did not establish runtime exploitability.

## Phase 2 dashboard

Added eleven responsive routes, dark and light themes, status checks, typed presentation components and empty states. No GitHub authorization or performance runs were added.

- Lint, strict type checking and all workspace production builds passed. npm test passed 12 of 12 tests, including four component tests with isolated fixtures.
- Playwright passed two Chrome tests at 375px and 1440px covering navigation, theme persistence, disabled authentication and mobile keyboard behavior. Docker was offline during these navigation tests.
- After starting Compose, both containers were healthy. A separate Chrome check confirmed three online statuses on Overview and Settings with all four performance metrics still empty. No database, queue or worker behavior changed. The worker service probe was not rerun for this UI change.

## Original foundation checks

Verified locally on Windows with Node 22.17.1, npm 10.9.2 and Docker Compose 5.8.1.

- Installed dependencies with npm install --ignore-scripts and ran npm run prepare explicitly. Prisma Client 6.19.3 generated. ESLint 9 is deprecated and retained for eslint-plugin-react 7.37.5 peer compatibility.
- npm run lint, npm run typecheck and npm run build passed. npm test passed five tests covering web health, port validation, worker dispatch and two API dependency states.
- Docker Desktop initially stopped. Started it and moved host bindings to PostgreSQL 15432 and Redis 16379 after a conflict on 6379. Both Compose health checks passed.
- Launched built apps temporarily using .env.example. GET /health and /ready on API port 4000 and GET /health and / on web port 3100 returned 200. The page rendered three online statuses. Ran tests/services.ts with Node and tsx. The real database and Redis readiness check and worker ping passed.
- Remote GitHub Actions results have not been verified. GitHub App and OpenAI integrations are deferred. No target application was audited.

Reference material consulted includes [Next.js installation](https://nextjs.org/docs/app/getting-started/installation), [Tailwind with Next.js](https://tailwindcss.com/docs/installation/framework-guides/nextjs) and [BullMQ workers](https://docs.bullmq.io/guide/workers).

## Pre-Phase 2 review

- Both Compose containers were healthy. npm run dev started all apps. Web /health and / returned 200 on port 3000, the page showed three online checks and npm run test:services passed against the API on port 4000. This exercised Prisma SELECT 1, a Redis queue read and a completed BullMQ ping. The temporary development processes were then stopped.

- Clean npm ci succeeded with lifecycle scripts on Node 22.17.1 and npm 10.9.2. Prisma CLI and Client both resolved to 6.19.3. Next.js 16.5.3 built with React 19.3.1. The resolved TypeScript configuration enables strict mode in all five workspaces and tests.
- npm run lint, npm run typecheck and npm run build passed. npm test passed 8 of 8 tests, including new PostgreSQL, Redis and API origin configuration cases.
- The original commit contained no matches for the checked private key, GitHub token, OpenAI key or npm auth patterns. The local database example is public. Ignore checks covered .env, local overrides, keys and generated outputs.
- npm ls confirmed BullMQ now resolves semver 7.8.6. Both npm audit and npm audit --omit=dev still reported four high-severity entries across prisma, @prisma/config, deepmerge-ts and effect. These trace to recursive merging and regular expression advisories. Review a compatible Prisma migration before production or processing untrusted input. npm recommended a major version change. No forced upgrade was applied.
- ESLint 9.39.5 is [end of life](https://eslint.org/version-support/). The installed eslint-plugin-react peer range stops at ESLint 9. Revisit this with the Next.js lint toolchain. npm also warned about transitive cron-parser 4 and node-abort-controller.

## 2026-12-23 Phase 3 local verification

Applied the persistence migration and checked migration status. Lint, type checking, production builds, 23 automated tests and six Chrome tests passed. Local API readiness, Redis worker processing and PostgreSQL onboarding passed. GitHub App credentials were absent. Live callback, installation permissions, private source access and webhook delivery remain unverified.

## 2026-12-23 Phase 3 review of 1e700e4

Repository disconnect and logout now record events only for deleted records. Express rejects oversized JSON with 413 and unsupported encodings with 415. Regression checks cover disconnect retries, cross-user requests and rejected bodies. Lint, typecheck and build passed. All 23 automated tests and 6 Chrome tests passed. The live local API readiness, worker probe and onboarding database fixture passed. GitHub returned no live test results because the local session endpoint reported configured=false. Pending OAuth state remains process-local.

## 2026-12-23 Phase 4 measurement milestone

Applied 202612230001_lighthouse. Added approved URL submission, session and ownership checks, BullMQ processing, isolated Chromium, encrypted artifacts, filtered history and six Lighthouse lab metrics. The local production build, lint, type checking, 28 automated tests, six Chrome tests, service probes and real sample audit passed. The service run exposed a compiled worker import-order failure, fixed and verified by rebuilding and starting the worker. Live GitHub and a public HTTPS deployment were unavailable. No repository checkout or AI execution occurred.

## 2026-12-23 Phase 4 review of 68cf360

The parser requires a successful matching main document and numeric, error-free lab audits. The API rechecks target approval and validates the session again after discovery. Lint, typecheck, build, 29 automated tests, six Chrome tests, local service probes and the real Lighthouse sample passed. Live GitHub App access and an authorized public HTTPS deployment were unavailable. The sample uses no external relay, so it cannot validate production egress or deployment identity.

## 2026-12-23 Phase 5 investigations

Applied 202612230002_investigation. Added consent-gated analysis, a pinned GitHub source reader, encrypted Lighthouse evidence extraction, structured output validation and an investigation report. Local lint, typecheck, build, 34 automated tests, seven browser cases, database and worker checks and the real Lighthouse timer passed. The timer scored 97 and had no supported findings. The three constructed investigations used an intercepted SDK transport. GitHub App credentials and OPENAI_API_KEY were unavailable. Live diagnosis quality is unverified.

## 2026-12-23 Phase 5 review of e69b075 - acceptance pending

Narrowed source excerpts to literal resource attributes and import expressions. Corrected basename matching and line numbers for alternate line endings. Lint, typecheck, production build, 35 automated tests, seven Chrome tests, Redis worker checks, PostgreSQL investigation fixtures and the local Lighthouse run passed. The sample had zero supported findings. OPENAI_API_KEY and GITHUB_APP_ID were absent. Live GitHub authorization, model behavior and adversarial evaluation remain open.

## 2026-12-23 Live setup checks

All four migrations current. App authentication succeeded with one selected-repository installation. Personal OAuth and deployment auditing remain unverified. The updated gpt-5.4-mini configuration passed build, lint, type checking and 35 automated tests. Live inference is blocked by the OpenAI API credit balance. Phase 5 remains open.

## Phase 5B

Added offline repository builds, progress, separate histories and on-demand Lighthouse diagnostics. Validated lint, typecheck, build, 39 unit tests, 8 Chrome tests, live services and the sample Lighthouse integration. See [measurement scope](../testing/audit-tests.md). Next.js export verification remains open. OpenAI is optional.

## Phase 6

Implemented [optimization review](../ai/optimization-agent.md) from cited analyses with consent, a one-file diff, encrypted application and rollback. Lint, type checking, production build, 44 unit tests, nine Chrome tests and live PostgreSQL and worker checks passed. The SDK and browser tests used fixtures. No paid inference, connected repository writes, candidate app tests or performance gains were verified. Phase 7 covers application-level regression checks.

## Phase 6 stabilization review

Tightened resource matching to require an exact diagnostic row and positive per-resource measurement. Fixed usage accounting for cancelled attempts and preserved rollback from the authenticated stored edit even when eligibility changes. Verified contention handling, authorization and encrypted persistence using PostgreSQL fixtures.

npm run lint, npm run typecheck, npm test (45 passed), npm run build, npm run test:services, npm run test:browser (nine passed) and npm run test:audit passed. Lighthouse 13.9.1 measured the bundled sample at 99 with zero supported findings. This was a pipeline regression check only. No live paid optimization or application-level candidate comparison was run. Phase 6 live acceptance remains open.

## Phase 7 controlled regression validation

Added TestRun scheduling, signed worker access, a revision-specific gate, encrypted logs and the Test this revision dashboard flow. Both versions of the controlled React priority edit passed Node tests, static builds and Playwright homepage checks. The negative control failed the candidate project test and smoke check despite a successful build. No OpenAI call or connected repository write was needed.

Local checks passed for lint, strict type checking, 48 unit tests, production build, ten Chrome tests, service checks, the bundled Lighthouse audit and the controlled regression exercise. The PostgreSQL regression test injected queue and executor adapters. The Docker fixture exercised the runner separately. Full live GitHub patch execution through the queue and Next.js export coverage remain open. See [setup and limitations](../testing/regression.md).

## Phase 7B isolated verification

Added a versioned twelve-check gate, baseline and candidate integrity checks, TypeScript and ESLint file inclusion, stricter TAP validation, build blocking and Playwright keyboard interaction. Expanded the dashboard with check-specific durations, command summaries, safe diagnostic logs and failure states. See [execution](../architecture/test-execution.md), [sandboxing](../security/sandboxing.md) and [regression tests](../testing/regression-tests.md).

Local lint, strict type checking, 51 unit tests, production build, ten Chrome tests, service checks, the Docker regression suite and the Lighthouse integration passed. The bundled Lighthouse sample scored 98 in this run. That is a pipeline check only. Both negative candidates were blocked. The fixture assertions cover the test process inside Docker. Live GitHub patch-to-worker acceptance, Next.js export coverage, rootless daemon deployment and performance comparisons remain unverified.

## Phase 8 - matched performance validation

Applied the experiment migration and added queued comparisons, encrypted reports, attempt history and a [recorded sample](../evidence/verified-improvements.md). Lint, type checking, 56 unit tests, production builds, 12 browser tests and the live service probe with database fixtures passed. The controlled React edit passed 12 checks and produced six matched measurements with an inconclusive verdict. A live model-generated GitHub patch remains unverified.


## Phase 9 draft publication

The review screen binds explicit approval to the patch, destination, experiment and PR content. The API checks access and evidence, persists approval and commit metadata, and refuses conflicting branches. Local migration, lint, production build and live service fixtures passed. A concurrent unit run failed once, followed by 60 passing tests. A concurrent Playwright run lost the Next server. See [GitHub test scope](../testing/github-integration-tests.md). App-authenticated end-to-end acceptance is pending a verified optimization and write grant.
Type checking passed. All 12 Chrome tests passed in 42.2 seconds with one worker, including the approval and link flow.

## Phase 10 validation, 2026-12-24

The overview and stage entry points resume work by repository, audit, finding and revision. The API derives progress from durable records. Queued cancellations use conditional updates. The controlled browser journey and database recovery scenarios passed. The real Next.js comparison was inconclusive. [Live acceptance and evidence](../testing/end-to-end.md) remain distinct. No external optimization was published.

## Cross-phase review, 2026-12-24

The workflow previously trusted the stored improvement label and publication checked counts and metric shape without recalculating the result. Both now require six artifact records, twelve eligible checks and a positive comparison recomputed from the ordered samples matching the stored comparison. This check does not reread the encrypted artifact contents. A PostgreSQL fixture retained the positive label while substituting neutral samples and confirmed both paths blocked advancement.

- Lint passed after removing a stale type import. Type checking, 60 tests, workspace production build and 13 serial Chrome tests passed. Full and production-only npm audit each reported zero advisories.
- Service readiness, BullMQ probe and onboarding database fixture passed. The controlled URL audit returned Lighthouse 13.9.1, score 97, zero supported findings and 34,011 encrypted bytes.
- Docker regression passed. Positive fixture 6d259049-d86d-4ba9-9f2f-35c9e38ffff7 passed all twelve checks. Candidate build failure 79a1ccb5-1d4f-49fb-ba2c-9749c5050a31 left functional testing unsupported. Broken keyboard interaction 50ea5e10-aea6-4fa4-8679-59745f43cf42 timed out as expected.
- The React and Next.js repeated benchmark suites were not rerun in this review. Their prior measurements remain inconclusive. Live GitHub revocation, funded model evaluation and an approved verified App draft remain open under the [acceptance checklist](../../PLANS.md#cross-phase-acceptance-review-2026-12-24). No remote writes or live model requests were made.

## Atlas validation, 2026-12-24

The [local Git sample](../testing/atlas.md) built and passed baseline checks. Lighthouse found an 838864-byte blocking dictionary script. The real investigation stopped at HTTP 429. The owner authorized a separate manual comparison. No GitHub publication was requested or performed. Workspace lint, typecheck, build, 60 automated tests, 13 browser tests, services, URL audit, isolated regression and the two controlled experiment suites passed. Both controlled experiments were inconclusive. Corrected strict typing of the independent sample verifier and checked it against encrypted React reports.

The user-approved manual defer edit passed twelve checks. Six encrypted measurements were independently checked. Increased and variable TBT prevented a verified improvement. Publication remains blocked.

The funded Atlas investigation succeeded. [Region payload profiling](../testing/atlas.md) supports testing a versioned per-region strategy. A new patch, functional parity checks and fresh matched performance results remain outstanding.

## Phase 11A validation

[Atlas run ec9a26bc-c353-42ee-b2cc-7719bf35db3a](../testing/atlas.md#phase-11a-matched-run) passed all twelve isolated checks and all-region equality. The independent verdict was inconclusive. No publishing. Workspace lint, strict type checks, 63 automated tests, production builds, 13 Chrome tests, service integration, URL audit and positive and negative Docker regression cases passed. The final browser assertion was scoped to the translations panel and exercised in the Atlas sandbox. Live GitHub integration and general multi-file support are outside this local recipe.

## Release rehearsal, 2026-12-24

The [deployment guide](../deployment/deployment-guide.md) separates the host worker from containerized services. See [results](../testing/final-test-report.md) and [operational gaps](../security/security-review.md). The original Atlas work was already committed. Publication remains blocked.

## Private HTTPS deployment rehearsal

Started from eb97672. Added an optional digest-pinned HTTPS overlay, service-specific setup guidance and recovery steps. Lint, types, 63 unit tests, 13 Chrome tests, workspace production build and both npm audits passed (zero reported findings). Base and overlay config --quiet passed. Docker Desktop was unresponsive, recovered after an approved restart and the development services were restored. Existing release images passed health and readiness. A production worker consumed a Redis probe. Nginx syntax, local certificate verification, authentication and 429 responses passed. Stopped the test worker and temporary proxy. Real HTTPS hosting, GitHub callbacks, signed deliveries, provider limits and restore drills remain open.
