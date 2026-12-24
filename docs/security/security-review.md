# Release security review

Scope covers the single-host demo and a focused source review. No public security certification or live provider penetration testing.

| Area | Evidence and remaining work |
| --- | --- |
| GitHub | github/router.ts checks origin and OAuth state. Session identifiers are digested and tokens use AES-256-GCM with user, session and expiry binding. Require HTTPS, protect keys separately from backups, review installation grants and test revocation with the release app. |
| Authorization | Keep server checks for installation, user and immutable revision. HMAC webhook verification uses timingSafeEqual. Keep raw body handling intact and verify real delivery and replay rejection before public access. Keep publication disabled by withholding write permissions. |
| SSRF | packages/config/src/audit.ts requires exact per-repository targets and rejects nonpublic DNS answers. runner.ts pins the relay and runs the browser offline. Keep sample.test out of operator policy and restrict worker egress. |
| Abuse and spend | Small request limits and route-specific guards exist. Each AI agent checks ten calls per user per hour and limits turns and wall time. Concurrent checks can race. The optional proxy adds ingress limits. There is no guaranteed monetary ceiling. Require a dedicated provider project, usage alerts and a kill switch before public access. |
| Execution | Offline, resource-bounded disposable jobs receive no host secrets. The host Docker controller is powerful. Separate its engine and credentials from other workloads. Release API and web drop capabilities and run as node. The shared build image includes development tooling. Scan images, patch and pin base digests before wider distribution. |
| Retention | Sealed evidence and local logs stay outside Git and image context. Restrict database, volume, Docker inspection and log access. Preserve Atlas originals. Set a deletion schedule for other reports and backups. No automated retention guarantee. |
| Recovery | The worker claims pending jobs conditionally, processes one audit at a time and closes on signals. Zero tolerated stalls can leave a running database record after abrupt termination. Alert on stale jobs, reconcile queue and database with the exact revision and review GitHub state before retry. Never replay publishing automatically. |

No new confirmed exploitable defect was isolated in this pass. Keep the release private until ingress, operational limits, retention and recovery are tested.

## HTTPS rehearsal and incident 44130066

GitHub still reports the failed GitGuardian check on 5ae6ea9. The four historical password interpolations in the cited Compose file reference variables without literal credential defaults. The fix in eb97672 removed those assignments. Only the GitHub Actions check was visible there. No rotation is indicated by those references alone. The private match and incident disposition are unavailable. An authorized owner must check both matches privately, mark confirmed placeholders as false positives or immediately rotate any exposed credential, review access logs and revoke affected sessions. Never paste matches into an issue.

The optional HTTPS proxy uses a pinned unprivileged image, no Docker socket, an independent demo login and no request access logs. Only POST webhook bypasses that login. The API checks HMAC on raw bytes when configured. OAuth uses a ten-minute one-use state binding, PKCE, HttpOnly cookies and Secure on HTTPS. Keep callback and frontend on the same host. The access gate strips Authorization before forwarding. Disable request logging at upstream infrastructure too.

Direct-client limits are 15 requests/s per IP with burst 50 and 32 simultaneous connections. Analysis and optimization POSTs share additional limits of 4/min per IP and 12/min for the proxy host with bursts of 4 and 6. These controls supplement the application checks. They cannot enforce a dollar cap. Default paid access stays off. Keep a separate provider project and an operator monitoring usage. Stop paid access on unexpected consumption. No automatic retention or stall recovery was added. Purge unneeded demo data after the agreed retention window, respecting backups, evidence consent and pending jobs. Verify restoration in a separate environment first.

Local TLS returned 401 without login, 200 for authenticated health and session, 404 for the internal proof route and 429 under burst. The unsigned webhook returned 404 with GitHub disabled. No live signature check or public deployment is implied.
