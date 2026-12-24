# Patch workflow

GET /api/github/optimization?findingId=... retrieves the current user's review. POST to the same path uses the authenticated same-origin proxy. Generate requires findingId, action "generate" and consent true. Apply and rollback require findingId, action "apply" or "rollback", patch id and revision. There is no publish operation. GitHub permissions remain read-only.

The server verifies the owner, live selection and commit before disclosure. Generation and mutations retrieve source using user and installation authorization and recheck access before persistence. Generation reuses saved results, limits attempts per user and serializes concurrent work per finding with the existing execution index.

## Isolated working tree

Each proposal uses a separate sparse working tree based on the immutable GitHub commit. Only one changed file is materialized in memory. Other paths inherit the pinned revision. No Git checkout, shell, repository execution or writes to the host workspace are needed.

1. Validate a server-generated edit against a parsed JSX node, allowed path, SHA-256 base digest, line and exact text. Parse the modified result and reverse it. Require exact original content including line endings.
2. Save the proposal under the originating analysis and optimization. CodePatch.artifactRef holds a versioned inline AES-GCM envelope using AUDIT_KEY with the analysis, commit and revision as authenticated data. Keep this key backed up. Only review fields and the changed line are returned.
3. Apply reconstructs and checks the candidate again before persisting the encrypted working file. Rollback uses the authenticated stored edit to reverse that file, compares it to freshly retrieved source and discards the overlay. This allows undo after eligibility rules tighten while retaining access, revision and digest checks. Both actions atomically compare and advance the revision and record an IntegrationEvent. Stale requests must reload.
4. A successful application indicates a local edit only. Functional checks, performance comparison, explicit publication approval and any future write permissions are separate gates. Never merge automatically.

Run npm test for the three recipes, conflicts, output validation and SDK transport fixture. Run npm run test:services with PostgreSQL, Redis, API and worker for persistence and rollback using fixture source and model decisions. Run npm run build and npm run test:browser for the mobile review flow using mocked responses.
