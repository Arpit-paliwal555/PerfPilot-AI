# Audit verification

Run npm test for URL approval, address filtering, job shape, duplicate delivery, failure handling and Lighthouse fixture parsing. Run npm run test:services with the API and worker running for the independent readiness and storage checks.

## Real browser and Lighthouse

Use a local test database and Redis. Install dependencies, configure .env, start Compose and run npm run migrate, npm run audit:image and npm run build. Install Playwright Chromium or set BROWSER_CHANNEL to chrome for an installed Chrome. With ports 3210 and 4210 free run `npm run test:audit`.

The test uses a temporary repository selection, encrypted session and GitHub provider fixture. It opens the production Next.js dashboard and submits the bundled reading timer through the UI. Express, PostgreSQL, a dedicated Redis queue, BullMQ, Docker, Chromium and Lighthouse are real. The sample address http://sample.test/ works only inside the isolated image. The test checks denied access, duplicate submissions, report decryption and metric consistency, dashboard rendering and access loss. It cleans up fixture rows and the dedicated queue. Raw reports for this bundled sample only are retained in the ignored .audit-evidence directory. Keep them local. Scores vary with load. Never use this run as a benchmark of a user repository.

For live acceptance configure a real GitHub App and a separately authorized public HTTPS deployment. Verify TLS and same-host resources, compare rendered values with the report, revoke access and verify further retrieval fails. Do not relax IP restrictions to test local services.

The six lab outputs are performance score, FCP, LCP, Speed Index, total blocking time and CLS. INP is a field measurement here and is not inferred from TBT. The supported rules include image-delivery-insight, render-blocking-insight, network-dependency-tree-insight, unused-javascript, bootup-time, legacy-javascript-insight and duplicated-javascript-insight. Unavailable and passing checks do not generate findings. Savings are estimates.

## Phase 5B verification

The authorized BlogsWithImages revision 768961c81a was queued through the backend with live GitHub access and measured in Docker. That stored run scored 67 with render-blocking, network dependency tree and unused JavaScript findings. A later database read decrypted the latest repository report (85/100, Lighthouse 13.9.1, 45 checks, 4 of 8 requests missing). These are separate offline lab observations. No code improvement can be inferred.

Run npm test for snapshot integrity, dependency policy, input validation and report filtering. Run npm run test:browser after building for the fixture repository submission, progress, reload and mode switch. Run npm run test:audit for real Lighthouse on the bundled sample with fixture authentication, raw metric comparison, browser reload and denial after revocation. Live GitHub browser submission and a Next.js static export were not independently tested in this review.
