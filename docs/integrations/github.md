# GitHub onboarding

Follow [App setup](../development/github-app.md) and the [permission guide](../security/github-permissions.md). Missing optional configuration leaves sign-in disabled. Run the migrations first.

Under /api/github the browser uses GET session and start. Express handles GET callback with single-use state, browser binding and PKCE. Pending flows expire after ten minutes and require the same API process. Completed sessions survive restarts with the same database and encryption key.

GET repositories discovers installations and reconciles selections against current access. POST repositories accepts id, ownerId and installationId as decimal strings. The server checks authorization again and resolves the default branch commit. Only paths and metadata reach the browser. POST disconnect accepts either `{"repositoryId":"51"}` (example ID) or `{"account":true}`. POST logout ends the current session. Browser writes require the configured origin. POST webhook goes directly to Express with the original signed bytes.

## Live acceptance still required

Use a dedicated authorized installation. Sign in, select a supported project, verify the SHA against GitHub and restart the API. Confirm the session survives. Check denial for another user without control. Remove access and verify signed delivery and refresh clear the selection. Test logout, account disconnect and reauthorization. Record sanitized outcomes only. Local provider fixtures cannot establish these results.
