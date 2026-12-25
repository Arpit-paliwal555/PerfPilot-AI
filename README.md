# PerfPilot AI

**GFG judges** — Extract the release ZIP and follow the [local startup guide](docs/submission/RUNNABLE_RELEASE.md). The recorded React comparison needs no provider accounts.

A solo hackathon project for measuring and improving authorized Next.js and React applications. The dashboard supports optional [GitHub App sign-in](docs/integrations/github.md), encrypted persistent sessions, local disconnect, read-only repository discovery and selection at an immutable commit. [Lighthouse audits](docs/architecture/audit-engine.md) run against isolated repository builds or approved URLs. The optional [root cause agent](docs/ai/root-cause-agent.md) investigates supported findings with explicit consent. The [optimization agent](docs/ai/optimization-agent.md) proposes constrained edits for cited findings. Apply and undo changes in a private working tree. Optional [draft publication](docs/integrations/pull-request-workflow.md) requires a verified improvement and explicit approval. See [sample verification](docs/testing/audit-tests.md).

Use Node 22.17+ on the 22.x line, npm 10 and Docker Compose.

```powershell
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
npm ci
npm run services -- up -d --wait
npm run migrate
npm run dev
```

Open the [dashboard](http://localhost:3000/dashboard) or [system status](http://localhost:3000/dashboard/settings) and run `npm run test:services` in a second terminal. See [setup](docs/development/setup.md), [architecture](docs/architecture/overview.md), [roadmap](PLANS.md) and [verification](docs/development/progress.md).

Follow the [GitHub App setup](docs/development/github-app.md) to enable [sign-in](http://localhost:3000/auth). Without credentials the public dashboard remains available.

Run these commands from the repository root with Docker running and npm lifecycle scripts enabled. The default API listens on port 4000. Verify [liveness](http://127.0.0.1:4000/health) and [database and queue readiness](http://127.0.0.1:4000/ready). The worker must also be running for the service test. Stop development with Ctrl+C and stop the containers with `npm run services -- down`.

## Audit without deploying

Connect a Vite React or statically exported Next.js repository with a root npm lockfile. Choose **Repositories > Audit performance > Build from GitHub > Start audit**. The dashboard shows the selected revision, lab metrics, findings, request failures and expandable checks. External services are blocked during measurement. See [worker setup and limitations](docs/architecture/audit-engine.md).

## Regression checks

With Docker and the [worker images](docs/testing/regression-tests.md) provisioned, open an applied optimization and choose **Test this revision**. Inspect patch integrity, TypeScript, ESLint, project tests, static builds and Playwright results for the original and modified versions. The controlled fixture command `npm run test:regression` runs both passing and failing cases without OpenAI, a deployment or a GitHub write.

## Performance validation

Open the [recorded comparison](http://localhost:3000/dashboard/tests/sample) after starting development. For an applied patch that passes isolated checks, start a comparison from Test Results. See the [measurement procedure](docs/testing/benchmark-methodology.md).

## Resume an optimization

Sign in, connect an authorized repository and open **Audit performance**. Submit an approved HTTPS URL or audit the pinned repository build. Select a supported finding, authorize investigation and patch generation, then apply in isolation. Run checks and a matched comparison. Use **Recent workflows** to resume a finding after navigation or reload. Only a verified improvement can reach explicit branch and draft approval. See [end-to-end testing](docs/testing/end-to-end.md) and [workflow states](docs/architecture/workflow-state-machine.md).

## Local Next.js acceptance sample

[Atlas reproduction and evidence](docs/testing/atlas.md) uses a dedicated Git snapshot, a generated region dictionary, isolated checks and the configured live investigator. Local evidence cannot authorize GitHub publication.

## Phase 11A

The [Atlas operator recipe](docs/architecture/atlas-multi-file.md) tests four coordinated changes against a pinned local Next.js sample. It checks all 280 region payloads, cache and failure handling, then runs matched Lighthouse measurements only after isolated verification. The operator needs the original encrypted investigation and its local Git snapshot. This path cannot publish a change.

## Release rehearsal

Start with the [deployment guide](docs/deployment/deployment-guide.md), [local test evidence](docs/testing/final-test-report.md) and [security review](docs/security/security-review.md). Use the [demo script](docs/submission/demo-script.md) and [submission checklist](docs/submission/submission-checklist.md). The Atlas recipe passed functional verification. Its performance outcome remains inconclusive and publication is blocked.

### Private HTTPS deployment

For an invited audience, use the [HTTPS overlay and recovery runbook](docs/deployment/deployment-guide.md#private-https-release) and [GitHub App configuration](docs/integrations/github.md#release-app). The proxy is loopback-only by default. A local certificate rehearsal verified login gating, rate limits and health routes. Public TLS, real provider delivery and recovery still require operator verification. Review [security limits](docs/security/security-review.md) before enabling external access.
