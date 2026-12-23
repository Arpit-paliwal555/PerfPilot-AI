# Isolated verification tests

## Setup

Use Node 22.17 or newer on the 22.x line, Docker with Linux x64 containers and the existing ignored AUDIT_KEY configuration. Run these from the root on the dedicated worker host.

```sh
npm ci
npm run audit:image
npm run regression:image
npm run test:regression
```

The operator harness uses tests/fixtures/regression and its own npm lockfile. It needs registry access on the trusted worker and never installs fixture packages on the host. It constructs one controlled Phase 6 script-priority change from fixture evidence. OpenAI and GitHub credentials are unnecessary. The harness prints check outcomes and stores encrypted pairs in .audit-evidence under unique IDs. It asserts expected failures, so the command succeeds only if the controls behave as expected.

| Case | Expected outcome |
| --- | --- |
| Positive | All twelve checks pass. Both versions open and close the same disclosure using the keyboard. |
| Failed build | A fixture-only Vite plugin rejects the modified module. Baseline passes. Candidate build fails and Playwright is unsupported. Advancement is blocked. |
| Broken interaction | A fixture-only transform prevents the candidate disclosure from opening. The build succeeds but Playwright times out. Advancement is blocked. |

The project suite checks the heading and script plus non-root execution, loopback-only interfaces, read-only root mount, no effective capabilities, no-new-privileges, seccomp filtering, no Docker socket and absence of selected service credentials. This is a runtime check of this fixture environment. Review [sandbox configuration](../security/sandboxing.md) before deployment.

## Platform checks

- Run npm test for digest and line conflicts, unsafe paths, missing and duplicate gate records, TAP skips, restricted log output and authorization failures.
- Run npm run test:services with the database, Redis, API and worker running. The service test uses fixture identity, source, queue and execution adapters to verify authenticated storage separately from Docker.
- Run npm run build and npm run test:browser for the dashboard including the blocked state and expandable logs. Run npm run test:audit separately to check the shared Lighthouse runner.
- For a live revision use the [verification workflow](../architecture/test-execution.md). Review each failed command, its duration, exit and log summary. Unsupported tools, untested files and missing functional controls require project or runner changes before retrying. No phase here deploys or publishes a patch.
