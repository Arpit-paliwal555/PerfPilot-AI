# Local release verification, 24 December 2026

Starting revision caa28947da5cc5a904d68df33fae0ae7b7a9a6cb. Windows host Node 22.17.1, Docker Linux containers. See the [runbook](../deployment/deployment-guide.md).

| Check | Result |
| --- | --- |
| npm run lint, npm run typecheck | Passed. New initializer also checked separately with ESLint. |
| npm test | 63 passed, zero skipped or failed |
| npm run build | API, Next.js and worker passed |
| BROWSER_CHANNEL=chrome npm run test:browser -- --workers=1 | 13 passed, including controlled and unavailable-service cases |
| npm run test:services | API readiness, Redis/BullMQ worker probe and onboarding database fixture passed. Development session configured, signed out. |
| BROWSER_CHANNEL=chrome npm run test:audit | Controlled sample passed. Lighthouse 13.9.1 score 77, FCP/LCP 859.88 ms, Speed Index 2096.60 ms, TBT 1149 ms, CLS 0, zero findings. A single pipeline smoke check. |
| npm audit and npm audit --omit=dev | Both returned zero findings in the root tree. Image packages and separate fixtures are outside that claim. The image install warned about deprecated ESLint 9.39.5 and node-abort-controller. |
| Atlas independent verifier | Reopened all six sealed reports. [Inconclusive](atlas.md#phase-11a-matched-run). No threshold or patch changes. |
| Separate release data services | Compose config, PostgreSQL 16 and Redis 7 health, Prisma deploy and host worker probe passed. A host web session request preceded API startup and returned unreachable. Compose gates web startup on readiness. |

Prior Atlas isolated checks remain historical. No new regression, test:next or test:experiment runs, live provider transactions, remote Actions run, cloud deployment or publication. Logs stay local under .audit-evidence/release-*.

## Container verification

Built both Linux targets from infra/docker/Dockerfile. The API image found six migrations and none pending on the second deploy. Compose up --wait reported healthy web, API, Redis and PostgreSQL. After API readiness the web proxy returned configured=false and user=null as expected for the generated release defaults. The foreground host worker completed a real Redis probe before the test harness stopped it. This verifies local startup and connectivity only. The controlled Lighthouse integration above ran separately against development services.
