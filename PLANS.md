# Delivery roadmap

Each stage requires passing static checks, regression tests and reproducible evidence. Block downstream steps on missing or failed prerequisites.

1. **Foundation.** Build all workspaces, test live and degraded HTTP responses, validate Compose and demonstrate a real queued ping with local services.
2. **GitHub access.** Add GitHub App installation and user authorization with Octokit. Persist installation, repository, immutable commit and run state through Prisma migrations. Verify signed callbacks, reject revoked or cross-user access and unsupported frameworks, and deduplicate submissions.
3. **Isolated execution.** Build a disposable runner with bounded CPU, memory, time, filesystem and egress. Prove cancellation, teardown and denial of host and credential access before running authorized project builds.
4. **Baseline.** Queue a reproducible build and run Lighthouse CI and Playwright against a selected route. Store raw reports, browser version, settings, commit, traces and repeated measurements. Surface failed builds and incomplete runs explicitly.
5. **Diagnosis.** Use OpenAI Agents SDK with read-only tools and schema validation. Link each finding to a measured diagnostic and source location. Reject unsupported conclusions and test prompt injection resistance.
6. **Patch.** Generate a small reviewable diff in an isolated checkout. Enforce path and size limits, reject secret and workflow changes and verify clean application to the selected commit.
7. **Tests.** Execute project checks and Playwright smoke tests for baseline and candidate. Preserve logs and exit codes. Missing or failing required checks prevent promotion.
8. **Verification.** Rerun identical audits under controlled conditions. Compare medians across at least three runs per variant against predefined improvement and regression budgets. Mark noisy or insufficient evidence inconclusive. Display measured results and diff using shadcn/ui and Recharts.
9. **Draft PR.** Require explicit approval, fresh authorization and unchanged base commit. Push a dedicated branch, open one draft PR with measurements, limitations and tests, and handle retries without duplicates.
10. **Demo and release.** Exercise the full flow on an authorized sample, including failure and revocation paths. Verify retention cleanup, rate limits, cost caps and replayable CI evidence. Publish setup, demo instructions and known limitations.
