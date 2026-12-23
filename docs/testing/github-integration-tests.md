# Draft integration tests

- Run `npm test` first. The GitHub adapter fixtures check strict consent, single-file edits, preserved mode, parent SHA, draft-only creation, retry reconciliation, conflicting refs, closed PRs and denied authorization.
- Run `npm run test:services` with PostgreSQL, Redis, API and worker running. The disposable onboarding fixture uses controlled measurements and a mock transport. It rejects a failed experiment and a stale digest, interrupts after commit preparation and checks persisted failure and head SHA.
- Run `npm run build` and `npm run test:browser` for the intercepted preview, approval request and PR link.
- For end-to-end acceptance, use an approved test installation, a real measured improvement, and the [review procedure](../integrations/pull-request-workflow.md). Confirm the exact diff, unchanged base, draft status, evidence, saved URL and repeat submission without another PR. Repeat with revoked permissions. Never substitute fixture metrics in a live optimization PR.

## Live transport evidence

On 2026-12-24, after mocked operations passed, the owner approved one documentation-only test on BlogsWithImages. The App had Contents read and no Pull requests permission. A separately approved Git Credential Manager identity created a one-file child commit and exercised the shared GitHub reference and draft adapter. [Draft 1](https://github.com/Arpit-paliwal555/BlogsWithImages/pull/1) used head `c1a1078813fac3ec3032b5951683da2d2875e35f` and unchanged main `768961c81a1164cbd4988920c930b4dcef155e3d`. GitHub returned draft status and one added line in docs/perfpilot-draft-test.md. No merge or performance claim. The application has no Git Credential Manager fallback. Live App publication and full verified patch acceptance remain open.
