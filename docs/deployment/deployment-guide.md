# Single-host release rehearsal

Upgrading from the original release configuration? Run `node infra/docker/init.mjs --bindings-only` once from the root before using Compose. Skip the normal initialization step below. This preserves existing credentials and creates three ignored files (.env.postgres, .env.redis and .env.database) that reference the release variables. Fresh installations create them automatically. Keep using the explicit release env file and a clean shell.

Use a trusted dedicated host with Node 22.17+ (prefer a maintained patched LTS), Git, npm, Chrome, Docker Compose v2 and Linux containers. Work at the repository root with a clean shell and no inherited service variables. Keep development and release volumes separate. These commands use POSIX shell syntax. On Windows use npm.cmd and run each command separately.

```sh
npm ci
npm run build
node infra/docker/init.mjs
docker compose --env-file .env.release -f infra/docker/release.yaml config --quiet
docker compose --env-file .env.release -f infra/docker/release.yaml build
docker compose --env-file .env.release -f infra/docker/release.yaml up -d --wait postgres redis
docker compose --env-file .env.release -f infra/docker/release.yaml run --rm --no-deps api npm run migrate
docker compose --env-file .env.release -f infra/docker/release.yaml up -d --wait
npm run audit:image
npm run regression:image
node --env-file=.env.worker apps/worker/dist/index.js
```

The initializer is the release environment template. Run once. It refuses overwrites. Protect generated files with owner-only permissions or Windows ACLs. Keep .secrets dedicated to this instance. The local defaults disable authentication and paid calls. Use http://localhost:3300 and a separate release GitHub App. Follow [GitHub setup](../integrations/github.md). Put only its RSA key in .secrets/github.pem readable by container UID 1000. Enable APP_KEY_PATH in .env.release and fill the commented GitHub group in .env.api. Configure the matching callback and webhook. Set OPENAI_API_KEY only in .env.api if authorized. Keep AUDIT_KEY, WEB_ORIGIN and exact AUDIT_TARGETS identical between API and worker. Never reuse token and report keys. Recreate API and restart worker after configuration changes.

Supervise the foreground worker with restart on failure, root working directory and a dedicated account with a separate, preferably rootless Docker engine. Do not mount a Docker socket into app or job containers. Limit inbound access to the host. Redis uses authentication, AOF and noeviction. Monitor disk, memory and queue age. Only loopback exposes ports 25432, 26379, 4400 and 3300. Before public use terminate TLS, set the HTTPS web origin and callback on the same host, forward only /api/github/callback and /api/github/webhook directly to API, send other public traffic to web and apply ingress quotas. Disable access logging for OAuth queries. Do not expose internal proof routes.

From another shell check /health on web, /ready on API and run the probe below. Readiness alone does not exercise a worker.

```sh
curl -fsS http://127.0.0.1:3300/health
curl -fsS http://127.0.0.1:4400/ready
node --env-file=.env.worker --import tsx apps/api/tests/services.ts
```

Drain workers before upgrades. Back up PostgreSQL, Redis and keys separately before migrate deploy. Restore to a separate instance and verify compatibility before rolling back schema changes. Stop the worker gracefully then run docker compose --env-file .env.release -f infra/docker/release.yaml down to preserve volumes. Never regenerate passwords against existing volumes. Review [risks](../security/security-review.md) before external access.
