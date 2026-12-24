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

## Private HTTPS release

Use the root initializer above as the production template. The optional overlay adds only an HTTPS listener. On a dedicated host set PUBLIC_HOST to a trusted bare DNS name in .env.release, with no scheme, punctuation beyond dots and hyphens, path or port. Leave HTTPS_BIND at 127.0.0.1 until verification. Use HTTPS_PORT=443. Set WEB_ORIGIN in .env.api and .env.worker to https://demo.example.org with your real domain substituted. Follow [GitHub setup](../integrations/github.md#release-app). Use an operator-managed certificate and DNS validation. Keep port 80 closed.

Create .edge outside the image context at the repository root. Provision fullchain.pem and privkey.pem there from the certificate issuer. Generate the separate demo login interactively with `htpasswd -cB .edge/users judge` on first setup only. Use strong unique credentials delivered privately. Restrict directory traversal and file reads to the operator and the proxy container user (check the deployed image UID and user namespace mapping). Keep the App key in .secrets only. The proxy cannot read it. Never commit, print, paste or upload environment files, password hashes, database exports or private keys.

```sh
edge() {
  docker compose --env-file .env.release -f infra/docker/release.yaml -f infra/docker/https.yaml "$@"
}
edge config --quiet
edge run --rm --no-deps edge nginx -t
edge up -d --wait
edge ps
curl --fail --user judge https://demo.example.org/health
```

Use curl --resolve demo.example.org:443:127.0.0.1 before DNS cutover. Without credentials expect 401. Verify signed-in session, callback, invalid webhook rejection, genuine GitHub delivery, worker probe and a controlled audit. Confirm TLS trust, paid endpoint throttling and no sensitive request logging. Only then set HTTPS_BIND to the intended interface and recreate edge. Firewall all inbound ports except HTTPS and restricted operator access. Keep ports 2375/2376 closed and never expose the engine socket. Reject direct public traffic to web, API, PostgreSQL and Redis. Test externally. Proxy IP quotas assume direct connections without a CDN. Rotate the certificate and login files before expiry, run nginx -t and reload with `edge exec edge nginx -s reload`. Pin tested images by digest for the submission host.

## Secrets, backup and recovery

Generate the files once with a restrictive umask (077). Keep .env.release, .env.worker, .env.api, .secrets and .edge owner-restricted with only required container reads. Keep a separate encrypted, access-controlled escrow of the App key, token key, report key and service credentials. Plan re-encryption or session invalidation before key rotation. Disable paid calls by removing OPENAI_API_KEY and recreating API. Never run the worker with a developer shell containing provider keys.

Before migrations close ingress, drain jobs, stop worker and API and record the release SHA and image digests. On the POSIX release host, with the edge function above and a protected encrypted backup mount, run the following. Use unique filenames for every backup.

```sh
umask 077
edge exec -T postgres pg_dump -U perfpilot -Fc perfpilot > /secure/backup/release.dump
edge exec -T postgres pg_restore --list < /secure/backup/release.dump > /dev/null
edge stop redis
```

Take a consistent storage snapshot of the stopped queue volume including AOF files. Restart Redis before the migration command in the rehearsal. Require successful dump and snapshot, monitor free space and retain encrypted backups according to the demo consent window. Restore first into a separate isolated stack with empty volumes and no outbound access. Restore the queue snapshot while Redis is stopped. On that recovery stack use `edge exec -T postgres pg_restore --exit-on-error -U perfpilot -d perfpilot < /secure/backup/release.dump` against a fresh empty database. Restore matching keys and compatible images. Check migration status, report decryption, database counts and outstanding jobs before enabling workers. Reconcile publishing with GitHub manually before resuming. Verify readiness and worker probe, then reopen ingress. Rehearse recovery before relying on it.
