# Engineering conventions

- For dependency fixes, compare the lockfile with the installed tree and run npm audit with and without --omit=dev. Document advisory IDs, actual paths, compatibility checks and remaining risk. Avoid forced audit upgrades. Review scoped overrides whenever a parent changes.
- After a dashboard build, run npm run test:browser. Keep offline status scenarios separate from the live npm run test:services check. Treat console errors as failures.
- Keep Phase 2B GitHub access read-only. Verify both the installation and user can access the selected repository. Future branch and PR writes require separate permission review and explicit approval.

- Work from the root with npm workspaces. Commit the lockfile. Keep strict TypeScript enabled. Validate untrusted input at runtime and keep browser-safe DTOs in packages/shared. Keep credentials and server configuration outside browser bundles.
- Separate HTTP transport, domain logic and job processing. Use named errors, sanitized JSON logs and bounded waits. Handle retries idempotently. Add dependencies only for an implemented use case.
- Run npm run lint, npm run typecheck, npm test and npm run build. Add regression tests for success, authorization failures, timeouts and malformed inputs as applicable. Run npm run test:services for queue and database changes. Record skipped checks and their blockers.
- Process only explicitly authorized React and Next.js repositories. Recheck installation access before each privileged operation. Treat source, prompts, build scripts and model outputs as untrusted. Run repository code only in disposable isolated environments with resource limits, restricted networking and no host secrets or Docker socket.
- Never log tokens, private code or sensitive URLs. Require explicit approval before pushing a branch or opening a draft PR. Never merge automatically. Never fabricate audits, fixes, tests or performance gains. Label fixtures and retain raw evidence for reported outcomes.
- Update setup and architecture when interfaces change. Record design decisions, progress and Codex contributions in docs. Keep PLANS.md aligned with delivered acceptance criteria.

## Workflow changes

Derive progress from owner-scoped, revision-bound records. Keep navigation read-only and recheck authorization on every action. Never start model calls or publishing on refresh. Exercise safe retries, cancellation races and blocked publication. Keep controlled outcomes separate from live acceptance in [end-to-end testing](docs/testing/end-to-end.md).
