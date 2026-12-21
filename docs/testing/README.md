# Verification

npm test uses Node's test runner with ephemeral HTTP ports and injected dependency outcomes. These checks need no running services.

With Compose, API and worker running, execute npm run test:services. It checks API readiness then waits up to ten seconds for a new BullMQ job result. A missing worker must fail this check. Stop Redis to verify /ready returns 503 while /health stays available. Restart services afterwards.
