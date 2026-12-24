import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";

const secret = () => randomBytes(32).toString("hex");
const db = secret();
const redis = secret();
const policy = `WEB_ORIGIN=http://localhost:3300
AUDIT_KEY=${secret()}
AUDIT_TARGETS=
`;
const files = {
  ".env.release": `DB_PASSWORD=${db}
REDIS_PASSWORD=${redis}
# APP_KEY_PATH=/run/perfpilot/github.pem
`,
  ".env.api": `${policy}# GITHUB_CALLBACK_URL=http://localhost:4400/api/github/callback
# GITHUB_APP_ID=
# GITHUB_APP_SLUG=
# GITHUB_CLIENT_ID=
# GITHUB_CLIENT_SECRET=
# GITHUB_TOKEN_KEY=${secret()}
# GITHUB_WEBHOOK_SECRET=${secret()}
# OPENAI_API_KEY=
`,
  ".env.worker": `${policy}NODE_ENV=production
DATABASE_URL=postgresql://perfpilot:${db}@127.0.0.1:25432/perfpilot
REDIS_HOST=127.0.0.1
REDIS_PORT=26379
REDIS_PASSWORD=${redis}
API_PORT=4400
`,
};
if (
  !existsSync("infra/docker/release.yaml") ||
  Object.keys(files).some((path) => existsSync(path))
)
  throw new Error("Run from root with no existing release env files");
mkdirSync(".secrets", { recursive: true, mode: 0o700 });
for (const [path, content] of Object.entries(files))
  writeFileSync(path, content, { mode: 0o600, flag: "wx" });
