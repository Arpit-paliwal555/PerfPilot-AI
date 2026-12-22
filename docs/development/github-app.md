# GitHub App setup

Use a development GitHub App you administer and an explicitly authorized test project. Keep this separate from the Git credentials that publish PerfPilot itself.

1. Create a GitHub App under GitHub developer settings. For the local web server use `http://localhost:3000` as the homepage. Set the user authorization callback to `http://localhost:4000/api/github/callback`. Leave the installation setup redirect blank and start user authorization from PerfPilot. Keep user token expiration enabled.
2. Choose repository permissions Metadata read and Contents read. Do not request write, organization or account permissions. Install only on selected repositories. Subscribe to repository events for transfers and deletions. Installation changes and authorization revocations also have handlers.
3. Configure a public HTTPS webhook URL forwarding only POST `/api/github/webhook` to Express on port 4000. Use JSON and a unique random webhook secret of at least 32 characters. For local work use a trusted development forwarder that does not persist payloads. Do not expose the database, Redis or the entire Express server. Without webhook delivery, active discovery still checks live permissions but immediate cleanup is unavailable.
4. Generate a client secret and app private key. Keep the PEM outside source control. In the ignored root .env, fill in the commented GitHub group from .env.example. Supply the numeric app ID, URL slug, client ID, client secret, absolute PEM path and webhook secret. Set GITHUB_TOKEN_KEY to an independent, securely generated 64-character hexadecimal key. Use forward slashes on Windows. Keep all secrets server-side. Never paste secrets into chat or commit them.
5. Run npm ci, npm run services -- up -d --wait, npm run migrate and npm run dev. Use localhost consistently in the browser. The callback and web origin must share a hostname and scheme because cookies are host-only. Production requires HTTPS. Route the callback and webhook directly to Express and redact OAuth query strings in access logs.
6. Visit /auth, continue with GitHub, open Repositories and select Manage GitHub access. Return and refresh after installation. Filter the accessible projects and connect one. Verify the stored SHA under Repository details. Sign out from the account screen.

## Manual acceptance

Verify that a second user without access cannot select the same IDs. Remove the project from the installation and refresh. Check that private details disappear and replayed webhook deliveries have no additional effect. Test a non-React project and an expired login. These live steps require real authorization and cannot be established by fixtures.

## Scope

Detection reads only the root package.json at the default branch commit. A React web project must declare react and react-dom. A next dependency selects Next.js. Mixed frameworks, React Native and absent or oversized manifests are rejected. Nested workspace detection is deferred. No code runs and no source is stored. On connection, the API also reads up to three regular entry files of at most 256 KiB each. Only paths are saved. Sessions survive API restarts. Pending sign-ins must restart.
