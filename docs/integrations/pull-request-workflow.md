# Reviewed draft publication

Run `npm run generate` and `npm run migrate`. Leave `GITHUB_DRAFTS` unset for read-only use. For approved repositories, grant the GitHub App Contents write and Pull requests write, approve updated installation permissions, set `GITHUB_DRAFTS=true` on the API, restart and sign in again. Check that the repository supports drafts and review Actions triggers before enabling writes. Never grant workflow editing or admin access. See [Git references](https://docs.github.com/en/rest/git/refs) and [draft creation](https://docs.github.com/en/rest/pulls/pulls#create-a-pull-request).

1. Open an applied optimization's test results. Both suites of twelve checks must pass (regression and experiment). The latest experiment must have six reports, six samples, six median comparisons and a verified improvement for the same revision. Inconclusive, failed, neutral and regressed runs stay visible and block publication.
2. Review the diff, repository, base, title and Markdown. Measurements are lab medians. The hypothesis remains tentative. Source links use the immutable commit. HTTPS deployments also link to the authenticated results page.
3. Choose **Approve branch push and draft PR**. This authorizes both external actions. Only the finding ID, preview digest and explicit consent are accepted by POST /api/github/draft. The server rechecks origin, session, ownership, installation, base, evidence and digest. The GitHub App user token remains server-side. Ordinary source inspection still requests a read-only installation token.
4. The API restores the encrypted working file, checks its original blob and mode, creates a child commit and creates a random perfpilot/ reference. It never updates an existing ref or merges. A branch push can trigger repository workflows.
5. The database reserves one publication per patch, records actor and approval time, branch, base, revision, experiment, head, GitHub ID, number and URL. Reopen test results to follow the saved link. Status is recorded at creation and does not track later GitHub changes.

## Recovery

On authorization failure, check installation access, user permissions and branch freshness. If a request times out, inspect GitHub first. An orphan branch or draft can exist after a partial failure. Retry the same preview with fresh approval. A pending reservation can be reclaimed after five minutes. The server reuses the saved commit, checks branch identity and searches open and closed PRs. It refuses conflicting heads and closed or converted drafts. A previous attempt for a different revision or experiment requires manual reconciliation. No automatic deletion or force push.

GitHub does not make the base check and PR creation atomic. If the base changes during publication, inspect any remote draft and repeat verification before review. Treat the evidence as specific to the recorded SHAs.
