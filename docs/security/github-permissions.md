# GitHub App permissions

Grant only mandatory Metadata read and Contents read. Limit installation to approved repositories. Follow GitHub's [installation API](https://docs.github.com/en/rest/apps/installations) and [blob permissions](https://docs.github.com/en/rest/git/blobs). No write, organization administration or pull request permissions are needed.

Discovery requires read access and personal ownership or repository administration. The API verifies the installation and scopes source access to one repository. Never execute fetched files. Local disconnect removes the user's selection or all their selections and sessions. It does not uninstall the App or revoke GitHub-side grants. Use GitHub settings for that.

Keep the App PEM, OAuth secret, webhook secret and independent GITHUB_TOKEN_KEY outside source control and browser configuration. The token key is 32 random bytes encoded as 64 hex characters. AES-256-GCM binds each stored token to session, user and expiry. Protect backups separately from the key. For rotation invalidate sessions, deploy the new key consistently and require sign-in again. Never log tokens or webhook bodies.


## Phase 9 draft publication

The read-only guidance above covers discovery, onboarding and source reading. Only for [approved publication](../integrations/pull-request-workflow.md), enable Contents write and Pull requests write for explicitly selected repositories. GitHub App user tokens can exercise the intersection of user and App permissions. Keep the API flag disabled until reauthorization and repository workflow review.
