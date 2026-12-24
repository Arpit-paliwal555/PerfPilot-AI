# Release security review

Scope covers the single-host demo and a focused source review. No public security certification or live provider penetration testing.

| Area | Evidence and remaining work |
| --- | --- |
| GitHub | github/router.ts checks origin and OAuth state. Session identifiers are digested and tokens use AES-256-GCM with user, session and expiry binding. Require HTTPS, protect keys separately from backups, review installation grants and test revocation with the release app. |
| Authorization | Keep server checks for installation, user and immutable revision. HMAC webhook verification uses timingSafeEqual. Keep raw body handling intact and verify real delivery and replay rejection before public access. Keep publication disabled by withholding write permissions. |
| SSRF | packages/config/src/audit.ts requires exact per-repository targets and rejects nonpublic DNS answers. runner.ts pins the relay and runs the browser offline. Keep sample.test out of operator policy and restrict worker egress. |
| Abuse and spend | Small request limits and route-specific guards exist. Each AI agent checks ten calls per user per hour and limits turns and wall time. Concurrent checks can race. There is no guaranteed monetary ceiling or global ingress throttle. Require an authenticated demo audience, edge rate and concurrency limits, dedicated provider project, usage alerts and a kill switch before public access. |
| Execution | Offline, resource-bounded disposable jobs receive no host secrets. The host Docker controller is powerful. Separate its engine and credentials from other workloads. Release API and web drop capabilities and run as node. The shared build image includes development tooling. Scan images, patch and pin base digests before wider distribution. |
| Retention | Sealed evidence and local logs stay outside Git and image context. Restrict database, volume, Docker inspection and log access. Preserve Atlas originals. Set a deletion schedule for other reports and backups. No automated retention guarantee. |
| Recovery | The worker claims pending jobs conditionally, processes one audit at a time and closes on signals. Zero tolerated stalls can leave a running database record after abrupt termination. Alert on stale jobs, reconcile queue and database with the exact revision and review GitHub state before retry. Never replay publishing automatically. |

No new confirmed exploitable defect was isolated in this pass. Keep the release private until ingress, operational limits, retention and recovery are tested.
