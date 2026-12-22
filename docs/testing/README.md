# Verification

npm test uses Node's test runner with ephemeral HTTP ports and injected dependency outcomes. These checks need no running services.

GitHub tests use a generated ephemeral signing key and a fixture transport for Octokit. They do not contact GitHub. The signed-in Playwright cases intercept session and repository requests. Run npm run migrate before the service suite. Its onboarding probe writes randomly named fixture records in the local database and cleans up those IDs. See [live acceptance steps](../development/github-app.md#manual-acceptance).

With Compose, API and worker running, execute npm run test:services. It checks API readiness then waits up to ten seconds for a new BullMQ job result. A missing worker must fail this check. Stop Redis to verify /ready returns 503 while /health stays available. Restart services afterwards.
