# Phase 2 dependency audit

Review date 2026-12-22. Baseline dashboard commit 3fb2069 plus the local review changes. The lockfile and installed npm tree on Node 22.17.1 were checked against npm advisories. The initial six npm entries represent three distinct advisories and their affected parents.

## Initial findings

| Package | Installed | npm affected range | Fixed range or parent decision |
| --- | --- | --- | --- |
| deepmerge-ts | 7.1.5 | <8.0.0 | >=8.0.0 for [GHSA-ggr8-5vv4-36mx](https://github.com/advisories/GHSA-ggr8-5vv4-36mx), CVE-2026-40345, high |
| effect | 3.21.0 | <=3.22.0 | >=3.22.1 for [GHSA-7589-6fvf-x4pw](https://github.com/advisories/GHSA-7589-6fvf-x4pw), CVE-2026-121707, high |
| cron-parser | 4.9.0 | <=5.10.0 | >=5.10.1 for [GHSA-r9w7-75q6-r884](https://github.com/advisories/GHSA-r9w7-75q6-r884), CVE-2026-137058, moderate |
| @prisma/config | 6.19.3 | >=6.13.0-dev.1 | Inherited from deepmerge-ts and effect. No fixed upper boundary in the npm report. Check resolved children. |
| prisma | 6.19.3 | 6.13.0-dev.1 through 7.10.0 or 7.11.0-dev.1 through 8.1.0-dev.4 | Same two inherited findings. npm proposed 7.10.1 but its config pins effect 3.20.0. Parent ranges alone cannot establish remediation. |
| bullmq | 5.81.6 | 1.0.1 through 6.3.4 | Inherited from cron-parser. Above 6.3.4 falls outside the reported range. Verify the parser version independently. |

## Paths and reachability

- Root devDependency prisma and API dependency @prisma/client 6.19.3 share the Prisma CLI through its optional peer. npm ls --omit=dev included API → @prisma/client → prisma → @prisma/config → deepmerge-ts and effect. Treat both as present in the production tree even though the CLI primarily runs during setup and generation.
- Deepmerge-ts can exhaust the stack on recursive merge inputs. Effect can consume excessive CPU when matching certain template literal schemas. The app uses a constant Prisma readiness query. Review found no HTTP input flowing to configuration merges or these schemas. Keep the CLI on trusted project configuration. Do not load a submitted repository's configuration in this process.
- API and worker both have a production dependency on bullmq → cron-parser. The advisory concerns memory exhaustion from unbounded cron expansion. Only a fixed diagnostic ping is submitted by the integration test. No schedule input, repeat job API or user-controlled cron string is exposed. This limits observed reachability without proving absence in every code path.

## Migration choices

- Keep Prisma CLI and client aligned on 6.19.3. Override only @prisma/config@6.19.3 to deepmerge-ts 8.0.3 and effect 3.22.6. These differ from upstream pins. Verify the dynamic deepmerge import, config loading, schema validation, generation and PostgreSQL connectivity. Recheck on every parent update. A future Prisma 7 adoption requires reviewing module format, generated client location, datasource configuration, driver adapter and pooling. It is outside this fix and would still require checking Effect.
- Adopt [BullMQ 6](https://docs.bullmq.io/changelog) in both consumers. Cron-parser 5 changes its API, so directly forcing it under BullMQ 5 would bypass the upstream migration. BullMQ 6 removed legacy repeatable job APIs and changed paused job reporting. This code only reads waiting counts and uses Queue, Worker and QueueEvents. Install ioredis explicitly as the optional Redis peer. Retire the obsolete semver override. No queue data was cleared.
- No forced audit fix. Future updates should rerun a clean install, both audits, installed dependency inspection, builds, service and browser tests. Advisory clearance covers the inspected npm tree at review time. It does not cover container images, bundled code, the host runtime or a production deployment.

## Verified tree and residual risk

After npm ci, npm ls and npm ls --omit=dev confirmed the installed paths below. Both npm audit and npm audit --omit=dev reported zero vulnerabilities.

| Consumer | Installed path |
| --- | --- |
| Root CLI and API client peer | prisma 6.19.3 → @prisma/config 6.19.3 → deepmerge-ts 8.0.3 and effect 3.22.6 |
| API and worker | bullmq 6.9.0 → cron-parser 5.10.7 and ioredis 5.11.1 |

No known npm advisory remained in this scan. The version-specific overrides bypass Prisma's original dependency pins. They require reassessment when upgrading Prisma. The project has no business migrations yet, so migration compatibility remains untested. Installation also warned about unsupported ESLint 9 and deprecated node-abort-controller. Review these separately from the three advisories.

Prisma validation, client generation, configuration loading and a dynamic import merge check succeeded. Lint, type checking, 14 unit/component tests and production builds passed. The integration test confirmed a real readiness response and completed queue ping with the upgraded dependencies.

Playwright passed all four Chrome viewport cases after fixing a missing icon request. Browser tests used an intentionally unreachable API origin. The live integration test ran separately. See [progress](../development/progress.md) for the command results and limits.
