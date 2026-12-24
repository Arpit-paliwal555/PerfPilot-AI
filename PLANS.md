# Delivery roadmap

Each stage requires passing static checks, regression tests and reproducible evidence. Block downstream steps on missing or failed prerequisites.

1. **Foundation.** Build all workspaces, test live and degraded HTTP responses, validate Compose and demonstrate a real queued ping with local services.
2. **GitHub App Authentication and Repository Onboarding.** Phase 2B implemented with local authorization fixtures, PostgreSQL migration checks and browser tests. Live GitHub acceptance is pending [App configuration](docs/development/github-app.md). The criteria below remain the acceptance checklist.
   - **Dashboard review complete.** Eleven routes provide navigation, theme controls and empty states. Only authorized, connected projects have repository cards. Lighthouse history is available for measured targets. Patches await real results.
   - **Before live use.** Verify the callback, signed webhook delivery, selected-repository installation, removal and cross-user denial on GitHub. Track the [security review](docs/security/dependency-audit.md) as dependencies change.
   - Integrate a GitHub App through Octokit. Verify user authorization state and webhook signatures. Use least-privilege, short-lived installation tokens on the server.
   - Discover accessible repositories with pagination. Before saving a selection, recheck repository ownership, installation membership and the signed-in user's permissions against GitHub using stable IDs.
   - Detect Next.js or React from manifests at an immutable commit without executing code. Reject unsupported and ambiguous repositories.
   - Add Prisma models and repeatable migrations for users, installations, repositories and their access relationships. Deduplicate selections and persist the selected commit.
   - Provide a repository selection interface with loading, empty, revoked, unsupported and error states.
   - Test successful onboarding and denials for cross-user selection, forged callbacks, ownership changes, expired tokens and revoked access. Verify migrations on a fresh database.
   - Implement the [permission plan](#phase-2b-permission-plan) and test with a selected-repositories installation. Deny access after removal, suspension or transfer. Keep tokens and private keys out of logs, browser storage and job payloads.
3. **Persistent GitHub onboarding.** Store encrypted sessions and pipeline relations, verify owner or admin control, read bounded revision files and support local disconnect. Local review passed for encrypted storage, permission fixtures, bounded source reads, disconnect event accuracy and request limits. Repeat acceptance with a real selected-repository installation before relying on live access. Live acceptance remains open under [onboarding](docs/integrations/github.md).

3B. **Isolated execution.** Build a disposable runner with bounded CPU, memory, time, filesystem and egress. Prove cancellation, teardown and denial of host and credential access before running authorized project builds.
4. **Lighthouse URL audits.** Check repository and target authorization, queue an ID, run isolated Lighthouse, encrypt the report and show six lab metrics, progress and actionable findings. [Sample workflow](docs/testing/audit-tests.md) verified locally with a fixture identity. Review criteria include rejection of unsuccessful document responses, expired jobs, withdrawn targets and logout during discovery. Live GitHub and public HTTPS acceptance remain open.
4B. **Reproducible builds.** After the isolated execution milestone, verify deployed revisions, repeated runs, Lighthouse CI and trace retention.
5. **Diagnosis — acceptance pending.** [Root cause agent](docs/ai/root-cause-agent.md) implemented for supported image, JavaScript and render-blocking diagnostics. Verify citations against pinned GitHub excerpts, record effort and rationale and label hypotheses. Local SDK fixtures cover three cases. Keep this phase open until live GitHub access, model accuracy and adversarial behavior have been evaluated. For each supported issue, verify the measured rule, source ranges, uncertainty, recommendation and risks against an approved deployment. Record incorrect hypotheses and corrections separately from injected failures.
   **5B. Zero-deployment audits.** Start from a connected revision without a URL or OpenAI. Verify offline build, real Lighthouse measurement, encrypted persistence, separate histories, reload and revocation checks. Vite React measured with BlogsWithImages. Live Next.js static export verification remains open. See [test evidence](docs/testing/audit-tests.md).

6. **Patch - implemented with fixture verification.** [Constrained optimization](docs/ai/optimization-agent.md) generates a one-line review for an exact measured resource in a cited source file. [Isolated application](docs/architecture/patch-workflow.md) checks paths, size, syntax, base hash and rollback. No GitHub writes. Review verified exact diagnostic rows with positive measurements, pre-generation cancellation accounting, concurrent apply protection and rollback using fixtures. Acceptance remains open for live model selection on an authorized eligible finding and application-level behavior and performance verification in subsequent phases.
7. **Regression tests - controlled fixtures verified.** [Run checks](docs/testing/regression.md) on the pinned baseline and applied candidate. Require Node project tests, a static production build and Playwright homepage checks for both. Preserve bounded encrypted logs, timings and exit codes. Missing or failing checks block advancement. Controlled React positive and negative cases exercised. A controlled Next.js static export also passed the twelve checks. Live GitHub patch-to-worker acceptance remains open. Additional test frameworks are outside current coverage.
   **7B. Isolated verification - controlled suite passed.** [Require all twelve results](docs/architecture/test-execution.md) for the applied revision. Verify a valid edit, a failed production build and broken keyboard behavior using [controlled fixtures](docs/testing/regression-tests.md). Block skipped tests, uncovered files, unsupported tools, timeouts and infrastructure errors. Performance comparison remains separate.

8. **Performance validation - measured on a controlled patch.** [Compare three matched pairs](docs/architecture/performance-validation.md) across six metrics, retain encrypted reports and show variability, failed attempts and practical budgets. [Sample evidence](docs/evidence/verified-improvements.md) was inconclusive. Live GitHub-to-worker validation on a model-generated patch remains open.
9. **Draft PR.** Require explicit approval, fresh authorization and unchanged base commit. Push a dedicated branch, open one draft PR with measurements, limitations and tests, and handle retries without duplicates. Implemented with [integration evidence](docs/testing/github-integration-tests.md). Live acceptance remains open for an App-authorized verified optimization.
10. **End-to-end optimization workflow.** Restore the [current stage](docs/architecture/workflow-state-machine.md) for each authorized finding after reload. Support queued cancellation, retries and approval-bound drafts. [Controlled coverage](docs/testing/end-to-end.md) exercises the connected path. Live acceptance remains open until one authorized Next.js deployment completes the entire workflow through a measured improvement and App-created draft.
11. **Demo and release.** Exercise the full flow on an authorized sample, including failure and revocation paths. Verify retention cleanup, rate limits, cost caps and replayable CI evidence. Publish setup, demo instructions and known limitations.

## Cross-phase acceptance review, 2026-12-24

- **Local coverage** includes workspace and service checks, dashboard navigation, permission fixtures, controlled Lighthouse audits, source and patch validation, Docker regression checks, repeated measurements, queued cancellation and draft recovery. The dashboard and publication API now recompute positive comparisons before advancing.
- **Before a live demo** verify GitHub installation and webhook revocation with independent users, select an authorized Next.js static export and match the HTTPS deployment to its commit. Exercise a fresh repository build and an approved URL audit. Check cancellation and cleanup under interruption.
- **AI acceptance** needs funded live calls on eligible findings, manual citation and safety review across all three issue types, adversarial inputs and recorded corrections. Run an accepted edit through the isolated worker. Retain neutral or negative outcomes as measured.
- **Publication acceptance** needs passing checks, a reproducible measured improvement, App write permissions and separate explicit approval for a branch and draft. The documentation smoke test does not establish this.
- **Release work** includes deployment provenance, Lighthouse CI and trace retention, artifact cleanup, rate and cost limits, replayable demo evidence and setup rehearsal. Keep Phase 10 live acceptance and Phase 11 open.

## Phase 2B permission plan

| Operation | Minimum repository access | When |
| --- | --- | --- |
| [List accessible repositories](https://docs.github.com/en/rest/apps/installations#list-repositories-accessible-to-the-user-access-token) | Metadata read, included for GitHub Apps | Phase 2B |
| [Read manifests and source](https://docs.github.com/en/rest/repos/contents#get-repository-content) | Contents read | Phase 2B |
| [Create an optimization branch](https://docs.github.com/en/rest/git/refs#create-a-reference) and push ordinary file changes | Contents write | Opt-in Phase 9 only |
| [Open a draft PR](https://docs.github.com/en/rest/pulls/pulls#create-a-pull-request) from an existing branch | Pull requests write | Opt-in Phase 9 only |

Use the signed-in user's installation repositories and confirm installation access independently. Check stable repository and owner IDs, effective user permissions and the selected commit on the server. Scope installation tokens to the chosen repository and required permissions. Verify OAuth state, authenticate webhook payloads, deduplicate delivery IDs and invalidate stale grants. Do not request organization administration, member lists, workflows, secrets or Actions access. Keep workflow file changes out of scope. Reauthorize before expanding permissions. No automatic merges.

## Atlas acceptance follow-up

[Local Atlas baseline](docs/testing/atlas.md) verified a Next.js static build and a genuine render-blocking diagnostic. The funded source-linked investigation passed. Design a bounded multi-file change for per-region loading, verify translation parity and first lookup latency, then repeat matched benchmarks. Complete a separate GitHub-backed run on a selected repository before approval or publication. Keep the end-to-end milestone open.

The manual comparison was inconclusive. Investigate the increase in blocking time before any further proposal. Do not promote the manual patch.

## Phase 11A implementation

The [bounded Atlas workflow](docs/architecture/atlas-multi-file.md) uses the original source citation. The only authorized edits are the static generator, page, layout and dictionary test. Require immutable source and output hashes, all twelve checks, exact 280-region parity and independent comparison before considering publication. Live GitHub acceptance and approval remain separate.

Phase 11A local implementation and checks passed. The [six measurements](docs/testing/atlas.md#phase-11a-matched-run) were inconclusive. Keep publication blocked and investigate remaining main-thread work in the Next static assets.

## Release gate

Phase 11A is preserved in caa2894. The [release rehearsal](docs/testing/final-test-report.md) covers the local demo. Keep cloud deployment, remote CI confirmation, GitHub-backed optimization acceptance and approved draft publication open. Profile the long tasks before proposing another Atlas change. Do not discard the first run or change thresholds.

## Private deployment gate

The opt-in Nginx proxy passed loopback TLS, access and throttle checks with GitHub disabled. Before inviting judges verify the domain certificate, firewall, GitHub delivery and revocation, provider spending controls, artifact expiry and backup restoration. Confirm incident 44130066 in GitGuardian. Keep the live benchmark milestone independent of deployment.
