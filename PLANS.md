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
7. **Tests.** Execute project checks and Playwright smoke tests for baseline and candidate. Preserve logs and exit codes. Missing or failing required checks prevent promotion.
8. **Verification.** Rerun identical audits under controlled conditions. Compare medians across at least three runs per variant against predefined improvement and regression budgets. Mark noisy or insufficient evidence inconclusive. Display measured results and diff using shadcn/ui and Recharts.
9. **Draft PR.** Require explicit approval, fresh authorization and unchanged base commit. Push a dedicated branch, open one draft PR with measurements, limitations and tests, and handle retries without duplicates.
10. **Demo and release.** Exercise the full flow on an authorized sample, including failure and revocation paths. Verify retention cleanup, rate limits, cost caps and replayable CI evidence. Publish setup, demo instructions and known limitations.

## Phase 2B permission plan

| Operation | Minimum repository access | When |
| --- | --- | --- |
| [List accessible repositories](https://docs.github.com/en/rest/apps/installations#list-repositories-accessible-to-the-user-access-token) | Metadata read, included for GitHub Apps | Phase 2B |
| [Read manifests and source](https://docs.github.com/en/rest/repos/contents#get-repository-content) | Contents read | Phase 2B |
| [Create an optimization branch](https://docs.github.com/en/rest/git/refs#create-a-reference) and push ordinary file changes | Contents write | Future approved branch step |
| [Open a draft PR](https://docs.github.com/en/rest/pulls/pulls#create-a-pull-request) from an existing branch | Pull requests write | Future approved PR step |

Use the signed-in user's installation repositories and confirm installation access independently. Check stable repository and owner IDs, effective user permissions and the selected commit on the server. Scope installation tokens to the chosen repository and required permissions. Verify OAuth state, authenticate webhook payloads, deduplicate delivery IDs and invalidate stale grants. Do not request organization administration, member lists, workflows, secrets or Actions access. Keep workflow file changes out of scope. Reauthorize before expanding permissions. No automatic merges.
