# Regression checks for an applied revision

## Operator setup

Use the existing GitHub, PostgreSQL, Redis and AUDIT_KEY configuration. After npm ci and npm run audit:image, run npm run regression:image on the Docker worker host. Rebuild it after changing the Lighthouse image or Playwright dependency. The second image copies only the installed playwright-core package into the existing Chromium image. Restart API, web and worker together. No new GitHub permissions, OpenAI calls or migrations are required to test an existing patch.

In Optimization review, apply a patch and select **Test this revision**. Choose **Run regression checks**. Results remain scoped to the currently applied revision. A rollback or new revision invalidates access to the earlier gate. This step does not publish, merge or measure performance.

## Supported checks

Each variant uses the same pinned lockfile and filtered source snapshot. Only the verified overlay file differs. Supported projects use the existing Vite React or Next static export build layout. A package.json test script exactly equal to `node --test` is required. No arbitrary package scripts are dispatched. Node's built-in test discovery sees files admitted by the snapshot filter, including test, tests and __tests__ directories. Use JavaScript tests without lifecycle hooks or secrets. Jest, Vitest and custom build scripts remain unsupported.

1. Run Node with TAP output. Require exit zero, at least one passing test and no skipped, cancelled, failed or pending tests.
2. Run the framework production build in another clean container and require a static index.
3. Open the root in Playwright Chromium at 1280 by 800. Require successful navigation, nonempty visible body text and no console, script, request or HTTP failures. Outside requests are blocked. External dependencies can therefore block verification.

Missing, failed, interrupted and incomplete checks block advancement. Exit values for project and build are child process exit codes. Smoke uses zero or one for the browser verdict. No exit is shown for unavailable checks. These checks cannot establish behavioral equivalence or defend against a deliberately deceptive test suite. Review project coverage and test application-specific interactions separately.

## Controlled exercise

Run `npm run test:regression` with Docker available, both images provisioned, registry access and AUDIT_KEY set. This operator-only harness uses the locked React fixture in tests/fixtures/regression. It feeds deliberately constructed Lighthouse evidence and a controlled decision through the Phase 6 validator and applies the resulting fetchPriority edit. It also injects a changed heading and runtime exception as a negative control. Both variants run real commands and Playwright in isolation. Each pair prints a sanitized summary and writes an encrypted evidence file under ignored .audit-evidence, using its filename stem as authenticated ID.

Run npm test for gate and job contracts, npm run test:services with the API and worker for persistence and authorization fixtures, and npm run test:browser after the production build for dashboard behavior. Fixture runs do not seed the user's account or call OpenAI.
