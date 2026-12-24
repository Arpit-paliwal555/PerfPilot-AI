# Codex usage

Phase 2B added a read-only GitHub App adapter, Express authorization routes, a Next.js session proxy and onboarding interface, a generated Prisma migration and regression tests. Codex used the [GitHub App authorization guide](https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/generating-a-user-access-token-for-a-github-app), [installation API](https://docs.github.com/en/rest/apps/installations) and [webhook signature guide](https://docs.github.com/en/webhooks/using-webhooks/validating-webhook-deliveries). Local fixtures covered the GitHub boundary. Real services covered PostgreSQL, Redis and BullMQ. No third-party repository was read or modified.

Playwright console monitoring identified a missing favicon. Codex added the existing brand mark as an App Router icon and verified the rebuilt site in Chrome at all four widths.

During Phase 2 stabilization Codex inspected npm audit JSON, installed paths, registry metadata, GitHub advisories and GitHub App endpoint documentation. It applied scoped Prisma configuration overrides, migrated both queue consumers to BullMQ 6, moved the diagnostic test to the API workspace and expanded Playwright coverage. See the [dependency audit](../security/dependency-audit.md) and [validation record](../development/progress.md). No application repository was onboarded.

During review of 3fb2069, Codex checked the dashboard against AGENTS.md and PLANS.md, inspected server fetches, storage and diff rendering, and reviewed npm audit results. Codex corrected status classification and shared theme feedback, added regression coverage and ran the local checks recorded in [development progress](../development/progress.md). No GitHub operations or model evaluations were performed.

For the dashboard milestone, Codex inspected the existing HTTP endpoints and Next.js conventions, implemented eleven views, added typed display components and tests, and inspected local Chrome screenshots. Component fixtures stay in tests. Only service status uses live backend data. No repository code was fetched or evaluated.

Codex inspected the empty repository, queried npm metadata, reviewed framework documentation, authored the workspace, status UI, HTTP checks, worker, tests, workflow and documentation, and ran local checks. See [progress](../development/progress.md) for observed results. No external repository was processed.

The foundation review checked tracked files, workspace inheritance, package engine and peer ranges, npm advisories, install scripts and ignore rules. It added configuration validation and expanded the Phase 2 acceptance criteria. No GitHub App integration was implemented.

## 2026-12-23 Phase 3

Codex extended the existing GitHub flow with persistent encrypted sessions, controlled repository selection, bounded source reads, disconnect controls and pipeline storage. Ran npm run migrate, lint, typecheck, build, test:services, test:browser and npm test. The local session endpoint returned configured=false. Browser onboarding used intercepted responses.

## 2026-12-23 Phase 3 review

Codex compared the onboarding implementation with AGENTS.md and PLANS.md, corrected audit event handling and JSON parsing errors and extended tests/github.test.ts and apps/api/tests/onboarding.ts. Ran npm test, npm run lint, npm run typecheck, npm run build, npm run test:services and npm run test:browser with Chrome. All passed locally. GitHub provider and browser onboarding used fixtures.

## 2026-12-23 Phase 4

Codex implemented the API, migration, worker, Docker runner, dashboard and tests. Ran Prisma generation and migration, Docker image build, npm test, lint, typecheck, build, test:browser, test:services and test:audit. An accidental local dependency was removed from the isolated lockfile. Corrected worker initialization order and a PostgreSQL JSON comparison differing by one floating-point step. The final browser test submitted the bundled timer, verified denial and duplicate handling, decrypted the report and checked displayed blocking time. The sample report remains local in .audit-evidence. Repository identity and GitHub access were fixtures.

## 2026-12-23 Phase 4 review

Codex reviewed AGENTS.md, PLANS.md, API authorization, worker lifecycle, target filtering, report parsing and retained sample evidence. Added regression coverage for rejected document responses, metric errors, stale queue jobs, withdrawn target approval and logout during discovery. Ran npm test and npm run lint, typecheck, build, test:browser, test:services and test:audit. All passed. The signed API fixture verified HTTP 204 for valid access and 403 for each authorization loss. Sample reports remain ignored by Git.

## 2026-12-23 Phase 5

Codex inspected GitHub access, Prisma and encrypted audit data, implemented the investigation path and tests, and restored local Docker services after restart. Ran generation, migrations, lint, typecheck, npm test, production builds, test:browser, test:services and test:audit. Installed versions of @openai/agents 0.25.0 and openai 7.82.1 match the lockfile. Both npm audit scans reported zero vulnerabilities. The SDK tests used constructed responses. No real repository source was sent to OpenAI.

## 2026-12-23 Phase 5 review

Codex reviewed the implementation against AGENTS.md and PLANS.md. Changed evidence selection and added a regression for false name matches, adjacent private content, signed queries and carriage-return line positions. Ran npm test, npm run lint, npm run typecheck, npm run build, npm run test:browser, npm run test:services and npm run test:audit. Each passed locally. Git ignores .env and the local audit evidence directory.

## 2026-12-23 Local configuration check

Codex verified GitHub App identity and read-only permissions with the App API, and listed one selected repository using a metadata grant. The local sign-in redirect included PKCE, the expected callback and an HttpOnly cookie. OpenAI verification used synthetic inputs only. No private repository source was submitted.

## Phase 5B

Codex continued the existing implementation, checked the saved report through the server decryption and projection code, bounded lockfile paths and added browser coverage. Excluded local evidence from lint and declared the CommonJS runner global. The first sample regression matched duplicate metric labels. Scoping to the selected run summary preserved the raw metric assertion and the repeat passed, including reload and revoked access.

## Phase 6

Codex implemented citation and resource matching, typed edit selection, isolated reversible changes, encrypted evidence, review controls and tests. A live proxy check exposed a plain-text origin denial interpreted as a service failure. The API now responds with JSON and the proxy returned 401 for anonymous reads and writes and 403 for a rejected origin. The initial service probe hit a temporarily unavailable API listener. After readiness returned the service tests passed, including stale revisions and wrong-owner checks. A concurrent repeat type check terminated inside Node after an earlier successful run. Running npm run typecheck separately on the final changes passed.

## Phase 6 review of 37e691d

Codex compared the branch with AGENTS.md and the patch acceptance criteria. A new unit case reproduced acceptance of a URL nested under a different resource. The database fixture also failed with the new pre-call revocation assertion. After fixes the suites passed. Inspection of the installed Lighthouse image audit and saved diagnostic field names informed the per-rule measurement checks. The database fixture issued two simultaneous apply commands for one revision and verified one success, one rejection and successful rollback. No connected repository was modified.

## Phase 7

Codex preserved the Phase 6 review in 3a8caeb and implemented a versioned regression gate on a separate branch. Built the Playwright runner from the installed package and the existing Chromium image. The React priority patch passed six real Docker checks. The deliberately broken candidate built successfully but returned project exit 1 and smoke verdict 1 with an exception and empty page. Local encrypted evidence IDs are e42e2703-4b7e-4bcd-91c9-24993fdfaf21 and 354fc124-829f-4a86-95ec-7a1f46e047ec respectively.

The development process exited during the heavy checks. Subsequent checks ran sequentially. Fixed two missing global declarations and scoped concurrency accounting after an unrelated pending suite blocked the database fixture. The service fixture uses an injected queue and test executor to check revision binding, duplicate submission, authorization and encrypted storage independently of the Docker exercise.

## Phase 7B review and verification

Codex extended the runner, checked the Docker daemon security options and added container assertions. The first positive run timed out because the Playwright selector still required a collapsed button after opening. Using the same aria-controls identifier throughout fixed the test. The interrupted final run had not saved a new pair, so the final verification was restarted.

Final controlled runs stored encrypted evidence locally under .audit-evidence using these IDs.

- 57822589-e73a-4bc3-9799-bf64f18bea0b passed all twelve checks, including runtime sandbox assertions.
- 8a3fd7c1-85fa-44ad-a903-5430129daf82 produced a candidate build exit of 1. The dependent browser test was unsupported. Advancement was denied.
- 31187b62-893e-4860-b514-cf2606766d46 built successfully but the candidate disclosure did not open. Playwright timed out and advancement was denied.

No input was sent to OpenAI or published to a connected repository. These are controlled runner tests, separate from live GitHub patch acceptance.

## Phase 8

Codex implemented experiment admission, isolated build reuse, comparison rules, encrypted persistence and the dashboard. The first sample exposed a missing favicon. Added an inline icon to both variants and repeated all six measurements. Retained both attempts locally and published only a sanitized [sample summary](verified-improvements.md). Browser checks covered failed history and the read-only sample. Database fixtures exercised interruption and retry handling.


## Phase 9 draft publication

Codex implemented the preview and approval flow, additive migration, GitHub adapter, failure recovery and tests. Mock operations preceded the [approved documentation-only GitHub test](../testing/github-integration-tests.md). The installed App lacked write permissions. No optimization was published or merged.

## Phase 10 validation, 2026-12-24

Codex integrated recent workflow progress across the API and dashboard, added owner-scoped queued cancellation and tested resuming URL audit evidence. Added an intercepted Playwright journey and exercised failed and repeated publishing with mocked GitHub responses and real database reservations. Recovered the interrupted Next.js build evidence and fixed the standalone lockfile without relaxing network isolation. See [results](../testing/end-to-end.md).

## Cross-phase review, 2026-12-24

Codex reviewed the roadmap, strict compiler settings, tracked environment file patterns, sandbox options, owner and revision filters, and draft approval checks. Moved the worker comparison into the shared package and added a database regression that replaces the samples with neutral measurements while retaining a positive summary. See [progress](../development/progress.md) for execution results.

## Atlas baseline

Codex prepared a standalone Next.js dictionary lookup, pinned a local Git snapshot and ran the isolated baseline. Corrected the encrypted marker lookup and submitted a real source-linked investigation request. The provider rejected the request for unavailable credit. See the [execution record](../testing/atlas.md).

After explicit authorization Codex tested the separate manual defer change with the existing patch validator, rollback check and isolated experiment. The new verifier reopened all six reports and independently reproduced the numeric comparison. The conclusion remained inconclusive. No thresholds changed.

Codex reviewed all six raw Atlas network and long-task diagnostics, retried the configured live investigator with the earlier experiment context and measured per-region payloads in an isolated test. The recommended region split is an engineering refinement of the model's chunking suggestion. See [Atlas](../testing/atlas.md).

## Phase 11A work

Codex authored the deterministic Atlas recipe, added file and digest checks and extended the worker verification path for the fixed local manifest. The first attempt stopped on a scope error before execution. The first built candidate timed out during Playwright and was discarded before benchmarking. A discovered validator problem excluded the supported sr-Latn language tag. The revised template permits script subtags. Extra checks cover rejected fetches and malformed responses. No model inference or external repository write was performed.

Codex scoped the offline retry assertion to the translations panel, then ran all twelve isolated checks, compared every generated region with the baseline and reopened all six reports with the existing independent verifier. See [measurements](../testing/atlas.md#phase-11a-matched-run).

## Release rehearsal, 2026-12-24

Codex checked tracked files and ignored keys, confirmed the baseline SHA, reopened sealed Lighthouse results, prepared a separate Compose stack and generated credential templates, extended CI and recorded local checks in the [release report](../testing/final-test-report.md). No push, PR or provider spending.

## Private release controls

Codex verified remote eb97672, reviewed historical GitGuardian metadata without disclosing values, added HTTPS configuration, extended CI Compose validation and documented the deployment procedure. Used a temporary localhost certificate, verified it explicitly, tested access and throttling twice including the pinned proxy, and checked the live local worker probe. No external deployment or new model execution. Details in the [security review](../security/security-review.md#https-rehearsal-and-incident-44130066).
