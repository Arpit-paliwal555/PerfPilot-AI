import { test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import {
  generateKeyPairSync,
  createHmac,
  createHash,
  randomUUID,
} from "node:crypto";
import { createApp } from "../apps/api/src/app";
import { githubRouter } from "../apps/api/src/github/router";
import { githubProvider, pages } from "../apps/api/src/github/provider";
import { githubConfig } from "../apps/api/src/github/config";
import {
  authorize,
  detectFramework,
  selection,
} from "../apps/api/src/github/domain";
import { revocation } from "../apps/api/src/github/webhook";
import type { Store } from "../apps/api/src/github/store";

const user = { id: "2", login: "fixture" };
const session = { user, expires: Date.now() + 600000, token: "fixture-user" };
const wanted = { id: "20", ownerId: "8", installationId: "10" };
const repo = { ...wanted, name: "org/site" };
const sha = "a".repeat(40);
const config = {
  appId: 1,
  clientId: "fixture",
  clientSecret: "fixture-secret",
  slug: "fixture",
  web: "http://localhost:3000",
  callback: "http://localhost:4000/api/github/callback",
  webhookSecret: "fixture-webhook-secret".repeat(2),
  privateKey: "",
};
const deps = { react: "19", "react-dom": "19" };

test("GitHub configuration disabled by default and partial secrets fail closed", () => {
  assert.equal(githubConfig({}), undefined);
  assert.throws(
    () => githubConfig({ GITHUB_CLIENT_SECRET: "fixture" }),
    /Invalid GitHub App/,
  );
});
test("root manifest detection rejects malformed, native and ambiguous projects", () => {
  assert.equal(
    detectFramework(JSON.stringify({ dependencies: deps })),
    "React",
  );
  assert.equal(
    detectFramework(
      JSON.stringify({ dependencies: deps, devDependencies: { next: "16" } }),
    ),
    "Next.js",
  );
  for (const input of [
    "{",
    "{}",
    "null",
    JSON.stringify({ dependencies: { ...deps, vue: "3" } }),
    JSON.stringify({ dependencies: { ...deps, "react-native": "1" } }),
  ])
    assert.throws(() => detectFramework(input), { status: 422 });
  assert.throws(() => selection.parse({ ...wanted, userId: "forged" }));
});
test("pagination includes the last page and refuses unbounded responses", async () => {
  assert.equal(
    (await pages(async (n) => (n === 1 ? Array(100).fill(n) : [n]))).length,
    101,
  );
  await assert.rejects(
    pages(async () => Array(100).fill(0)),
    { status: 429 },
  );
});
test("reject expired sessions, cross-user choices, transfers and removed access before reading source", async () => {
  let inspected = 0;
  const provider = {
    login: async () => session,
    discover: async () => [repo],
    inspect: async () => {
      inspected++;
      return { ...repo, commit: sha, framework: "React" as const };
    },
  };
  await assert.rejects(
    authorize(provider, { ...session, expires: 0 }, wanted),
    { status: 401 },
  );
  for (const patch of [
    { id: "21" },
    { ownerId: "42" },
    { installationId: "30" },
  ])
    await assert.rejects(
      authorize(provider, session, { ...wanted, ...patch }),
      { status: 403 },
    );
  await assert.rejects(
    authorize({ ...provider, discover: async () => [] }, session, wanted),
    { status: 403 },
  );
  assert.equal(inspected, 0);
});
test("Octokit fixture checks user identity, suspension, scoped token and immutable manifest ref", async () => {
  const key = generateKeyPairSync("rsa", { modulusLength: 2048 })
    .privateKey.export({ type: "pkcs8", format: "pem" })
    .toString();
  const owner = { id: 8, login: "org" };
  const installation = {
    id: 10,
    account: owner,
    app_id: 1,
    suspended_at: null,
  };
  const repository = {
    id: 20,
    name: "site",
    owner,
    permissions: { pull: true },
    default_branch: "main",
  };
  let suspended = false,
    scoped,
    ref,
    permissions = true;
  const provider = githubProvider(
    { ...config, privateKey: key },
    async (input, options) => {
      const url = new URL(String(input));
      const respond = (data: unknown) => Response.json(data);
      switch (url.pathname) {
        case "/login/oauth/access_token":
          return respond({ access_token: session.token });
        case "/user":
          return respond({ id: 2, login: "fixture" });
        case "/user/installations":
          return respond({
            installations: [
              {
                ...installation,
                suspended_at: suspended ? "2026-01-01" : null,
              },
            ],
          });
        case "/user/installations/10/repositories":
          return respond({ repositories: [repository] });
        case "/repos/org/site":
          return respond({ ...repository, permissions: { pull: permissions } });
        case "/repos/org/site/installation":
          return respond(installation);
        case "/app/installations/10/access_tokens":
          scoped = JSON.parse(String(options?.body));
          return respond({ token: "fixture-installation" });
        case "/repos/org/site/git/ref/heads/main":
          return respond({ object: { sha, type: "commit" } });
        case "/repos/org/site/contents/package.json": {
          ref = url.searchParams.get("ref");
          const raw = JSON.stringify({ dependencies: deps });
          return respond({
            type: "file",
            content: Buffer.from(raw).toString("base64"),
            size: raw.length,
            encoding: "base64",
          });
        }
        default:
          throw new Error("Unexpected fixture request");
      }
    },
  );
  const authenticated = await provider.login("fixture", "verifier");
  assert.deepEqual(authenticated.user, user);
  assert.deepEqual(await authorize(provider, authenticated, wanted), {
    ...repo,
    framework: "React",
    commit: sha,
  });
  assert.deepEqual(scoped, {
    repository_ids: [20],
    permissions: { contents: "read" },
  });
  assert.equal(ref, sha);
  await assert.rejects(
    provider.discover({ ...session, user: { ...user, id: "99" } }),
    { status: 403 },
  );
  permissions = false;
  await assert.rejects(authorize(provider, session, wanted), { status: 403 });
  suspended = true;
  assert.deepEqual(await provider.discover(session), []);
});
test("OAuth state and PKCE binding, session isolation, origin enforcement, signed revocation and logout", async (t) => {
  let verifier = "",
    saved = 0,
    deliveries = 0;
  const store: Store = {
    login: async () => {},
    read: async () => ({ repositories: [repo], selected: [], revoked: false }),
    save: async (id) => {
      assert.equal(id, user.id);
      saved++;
    },
    delivery: async () => {
      deliveries++;
      return true;
    },
  };
  const router = githubRouter(store, config, {
    login: async (_, v) => {
      verifier = v;
      return session;
    },
    discover: async () => [repo],
    inspect: async () => ({ ...repo, commit: sha, framework: "React" }),
  });
  const server = createApp(async () => {}, router).listen(0, "127.0.0.1");
  t.after(() => {
    server.close();
  });
  await once(server, "listening");
  const addr = server.address();
  assert.ok(addr && typeof addr === "object");
  const base = "http://127.0.0.1:" + addr.port + "/api/github";
  const get = (path: string, cookie = "") =>
    fetch(base + path, { redirect: "manual", headers: { cookie } });
  const start = async () => {
    const init = await get("/start");
    const url = new URL(init.headers.get("location")!);
    const cookie = init.headers.get("set-cookie")!.split(";")[0]!;
    return {
      url,
      cookie,
      path: "/callback?code=fixture&state=" + url.searchParams.get("state"),
    };
  };
  const bad = await start();
  assert.match(
    (await get(bad.path + "bad", bad.cookie)).headers.get("location")!,
    /failed/,
  );
  assert.equal(verifier, "");
  const good = await start();
  const callback = await get(good.path, good.cookie);
  assert.equal(
    callback.headers.get("location"),
    config.web + "/dashboard/repositories",
  );
  assert.equal(
    createHash("sha256").update(verifier).digest("base64url"),
    good.url.searchParams.get("code_challenge"),
  );
  assert.match(
    (await get(good.path, good.cookie)).headers.get("location")!,
    /failed/,
  );
  const raw = callback.headers.getSetCookie().find(value=>value.startsWith("pp_session="))!;
  assert.match(raw, /HttpOnly/);
  const cookie = raw.split(";")[0]!;
  assert.equal((await get("/repositories")).status, 401);
  assert.equal((await get("/repositories", cookie)).status, 200);
  assert.doesNotMatch(
    await (await get("/session", cookie)).text(),
    /fixture-user/,
  );
  const post = (origin: string) =>
    fetch(base + "/repositories", {
      method: "POST",
      headers: { origin, cookie, "content-type": "application/json" },
      body: JSON.stringify(wanted),
    });
  assert.equal((await post("https://invalid.example")).status, 403);
  assert.equal((await post(config.web)).status, 200);
  assert.equal(saved, 1);
  const body = JSON.stringify({ action: "revoked", sender: { id: 2 } });
  const send = (sig: string) =>
    fetch(base + "/webhook", {
      method: "POST",
      headers: {
        "x-github-delivery": randomUUID(),
        "x-github-event": "github_app_authorization",
        "x-hub-signature-256": sig,
        "content-type": "application/json",
      },
      body,
    });
  assert.equal((await send("forged")).status, 401);
  assert.equal(
    (
      await send(
        "sha256=" +
          createHmac("sha256", config.webhookSecret).update(body).digest("hex"),
      )
    ).status,
    204,
  );
  assert.equal(deliveries, 1);
  assert.equal((await get("/repositories", cookie)).status, 401);
  const fresh = await start();
  const next = (await get(fresh.path, fresh.cookie)).headers
    .getSetCookie().find(value=>value.startsWith("pp_session="))!
    .split(";")[0]!;
  assert.equal(
    (
      await fetch(base + "/logout", {
        method: "POST",
        headers: { origin: config.web, cookie: next },
      })
    ).status,
    204,
  );
  assert.equal((await get("/repositories", next)).status, 401);
  assert.deepEqual(
    revocation("installation_repositories", {
      action: "removed",
      installation: { id: 10 },
      repositories_removed: [{ id: 20 }],
    }),
    { installationId: "10", removed: ["20"] },
  );
});
