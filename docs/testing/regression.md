# Regression checks for an applied revision

## Operator setup

Use the existing GitHub, PostgreSQL, Redis and AUDIT_KEY configuration. After npm ci and npm run audit:image, run npm run regression:image on the Docker worker host. Rebuild it after changing the Lighthouse image or Playwright dependency. The second image copies only the installed playwright-core package into the existing Chromium image. Restart API, web and worker together. No new GitHub permissions, OpenAI calls or migrations are required to test an existing patch.

In Optimization review, apply a patch and select **Test this revision**. Choose **Run regression checks**. Results remain scoped to the currently applied revision. A rollback or new revision invalidates access to the earlier gate. This step does not publish, merge or measure performance.

## Phase 7B

See [the current suite and controlled fixtures](regression-tests.md) and [the twelve-check gate](../architecture/test-execution.md). A project must pass every required check on both variants.
