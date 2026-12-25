# PerfPilot AI v1.0.0-hackathon

This is a source release to run locally. It needs Docker, npm and a host worker. It contains no private credentials or prebuilt executable.

## Requirements

- 64-bit Windows, macOS or Linux
- Node.js 22.17 or later and npm 10
- Git and Docker with Compose v2 and Linux containers
- 8 GB RAM recommended. Lighthouse and repository verification need extra memory.
- Network access for npm and initial Docker image downloads

## Fresh installation

Extract the GitHub source ZIP to a short writable path. Run each block from the extracted folder containing package.json in a clean shell with no inherited database or provider variables. Use npm.cmd if PowerShell blocks npm.ps1. Reserve ports 3300, 4400, 25432 and 26379. Stop any older perfpilot-release stack first. Use a unique COMPOSE_PROJECT_NAME for a second installation to avoid sharing volumes and keep that name in every terminal.

```powershell
npm ci
node infra/docker/init.mjs
docker compose --env-file .env.release -f infra/docker/release.yaml up -d --build --wait postgres redis api web
docker compose --env-file .env.release -f infra/docker/release.yaml run --rm --no-deps api npm run migrate
npm run build
```

The host build is required because the worker runs on the host and its entry point is `apps/worker/dist/index.js`. Keep the host worker process running in a second terminal:

```powershell
node --env-file=.env.worker apps/worker/dist/index.js
```

In a third terminal, verify health and the actual Redis/BullMQ worker probe:

```powershell
Invoke-RestMethod http://localhost:3300/health
Invoke-RestMethod http://localhost:4400/ready
node --env-file=.env.worker --import tsx apps/api/tests/services.ts
```

Expect HTTP 200 from both endpoints and “Readiness and worker probe passed”. Open the dashboard at <http://localhost:3300/dashboard>. Open the stored demonstration at <http://localhost:3300/dashboard/tests/sample>. Inspect the recorded widget priority edit, individual measurements and median comparison. After setup the sample runs locally. Live repository jobs also require the runner images described in the [deployment guide](../deployment/deployment-guide.md).

## Environment configuration

The initializer creates ignored files `.env.release`, `.env.api`, `.env.worker`, `.env.postgres`, `.env.redis` and `.env.database`. It refuses to overwrite existing files. Keep these files private. Defaults leave GitHub and OpenAI disabled, so the stored demonstration requires no paid API credits. Live GitHub and AI features require separately configured credentials. Follow the [GitHub App setup](../integrations/github.md). The HTTPS overlay for a real public domain is documented in the [deployment guide](../deployment/deployment-guide.md).

Use the explicit Compose `--env-file .env.release` on every command. Do not print rendered Compose configuration or commit any generated environment files.

## Demo evidence and limitations

The `/dashboard/tests/sample` page presents a **stored controlled React fixture experiment**. Its results were captured earlier and are not a live audit of the judge's repository. It works without GitHub or OpenAI credentials.

Atlas is a separate Next.js experiment. A deterministic recipe replaced the global dictionary with a local default and cached, on-demand region data. Median LCP changed from 5107 ms to 790 ms, while median TBT changed from 101 ms to 710 ms. Score and TBT variation made the six-run result **inconclusive**. Publication was blocked. See [the complete Atlas evidence](../testing/atlas.md) and [the deterministic recipe](../architecture/atlas-multi-file.md).

Repository audits run source in disposable isolated containers. The worker therefore needs Docker access on its trusted host. Do not mount the Docker socket into the web or API containers. This release has not passed live public GitHub callback, webhook, cloud deployment, or recovery testing. It is a local judge runnable release.

## Troubleshooting

- Docker connection error: start Docker Desktop/Engine, enable Linux containers, then check `docker info`.
- Initializer says files exist: it is preserving existing local credentials. Do not delete files until you have backed up or intentionally reset this demo's volumes and keys.
- Compose cannot read `.env.*`: run the initializer from the repository root and keep those ignored files in place.
- API readiness fails: inspect PostgreSQL and Redis health with `docker compose --env-file .env.release -f infra/docker/release.yaml ps`, then inspect API logs without sharing secrets.
- Migrations fail: check PostgreSQL health, then rerun the migration command after the database is ready.
- A queued job stays queued: run the host worker command and ensure Docker is available to that same account.
- Port conflict: free local ports 25432, 26379, 3300 and 4400 before startup.
- GitHub or AI pages show unavailable: this is expected with default credentials. Use the stored demo route.

## Shutdown and data cleanup

Stop the worker with Ctrl+C. Preserve database and queue volumes while stopping services:

```powershell
docker compose --env-file .env.release -f infra/docker/release.yaml down
```

To remove this demo's stored database and queue data as well:

```powershell
docker compose --env-file .env.release -f infra/docker/release.yaml down --volumes
```

The latter deletes persisted data. It does not remove the ignored credentials.

## Release metadata

- Tag: `v1.0.0-hackathon`
- Title: `PerfPilot AI - GFG Hackathon Release`
- Release notes: [v1.0.0-hackathon.md](v1.0.0-hackathon.md)
- Before publishing, confirm the release tag points at the verified commit and GitHub Actions passed on that commit.
