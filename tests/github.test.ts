import { test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import {
  generateKeyPairSync,
  createHmac,
  createHash,
  randomUUID,
  randomBytes,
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
import {
  openToken,
  sealToken,
  sessionDigest,
} from "../apps/api/src/github/credentials";
import { readProject } from "../apps/api/src/github/source";

const user = { id: "2", login: "fixture" };
const session = { user, expires: Date.now() + 600000, token: "fixture-user" };
const wanted = { id: "20", ownerId: "8", installationId: "10" };
const repo = { ...wanted, name: "org/site" };
const sha = "a".repeat(40);
const config = {
  tokenKey: randomBytes(32),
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
test("encrypted credentials resist tampering, key changes and session substitution", () => {
  const binding = {
    id: sessionDigest(randomUUID()),
    userId: user.id,
    expiresAt: new Date(session.expires),
  };
  const sealed = sealToken(session.token, config.tokenKey, binding);
  assert.equal(openToken(sealed, config.tokenKey, binding), session.token);
  assert.ok(!sealed.includes(session.token));
  assert.notDeepEqual(
    sealed,
    sealToken(session.token, config.tokenKey, binding),
  );
  assert.throws(() => openToken(sealed, randomBytes(32), binding));
  assert.throws(() =>
    openToken(sealed, config.tokenKey, { ...binding, userId: "3" }),
  );
  sealed[28] = sealed[28]! ^ 1;
  assert.throws(() => openToken(sealed, config.tokenKey, binding));
});
test("source reader refuses symlink, submodule and oversized manifests before a blob read", async () => {
  for (const mode of ["120000", "160000", "100644"]) {
    let calls = 0;
    await assert.rejects(
      readProject(sha, async () =>
        ++calls === 1
          ? { sha, tree: { sha } }
          : {
              truncated: false,
              tree: [
                {
                  mode,
                  path: "package.json",
                  sha,
                  size: mode === "100644" ? 262145 : 16,
                },
              ],
            },
      ),
      { status: 422 },
    );
    assert.equal(calls, 2);
  }
});
test("GitHub errors are sanitized and fail closed", async () => {
  for (const [code, status] of [
    [401, 401],
    [403, 403],
    [404, 403],
    [429, 429],
    [500, 503],
  ] as const) {
    const provider = githubProvider(config, async () =>
      Response.json({ message: "private fixture" }, { status: code }),
    );
    await assert.rejects(provider.discover(session), {
      status,
      message: "GitHub request rejected",
    });
  }
});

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
  const owner = { id: 8, login: "org", type: "Organization" };
  const installation = {
    id: 10,
    account: owner,
    app_id: 1,
    repository_selection: "selected",
    suspended_at: null,
  };
  const repository = {
    id: 20,
    name: "site",
    owner,
    permissions: { pull: true, admin: true },
    private: true,
    default_branch: "main",
  };
  let suspended = false,
    scoped,
    ref,
    permissions = true;
  const manifest = JSON.stringify({ dependencies: deps });
  const source = "export default function App(){return null}";
  const fileSha = "b".repeat(40);
  let sourceRead = false;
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
          return respond({
            repositories: [
              repository,
              {
                ...repository,
                id: 21,
                permissions: { pull: true, admin: false },
              },
            ],
          });
        case "/repos/org/site":
          return respond({
            ...repository,
            permissions: { pull: true, admin: permissions },
          });
        case "/repos/org/site/installation":
          return respond(installation);
        case "/app/installations/10/access_tokens":
          scoped = JSON.parse(String(options?.body));
          return respond({ token: "fixture-installation" });
        case "/repos/org/site/git/ref/heads/main":
          return respond({ object: { sha, type: "commit" } });
        case "/repos/org/site/git/commits/" + sha:
          ref = sha;
          return respond({ sha, tree: { sha } });
        case "/repos/org/site/git/trees/" + sha:
          return respond({
            truncated: false,
            tree: [
              {
                path: "package.json",
                mode: "100644",
                sha,
                size: manifest.length,
              },
              {
                path: "App.tsx",
                mode: "100644",
                sha: fileSha,
                size: source.length,
              },
              { path: ".env", mode: "100644", sha: "c".repeat(40), size: 23 },
              {
                path: "main.jsx",
                mode: "120000",
                sha: "d".repeat(40),
                size: 12,
              },
            ],
          });
        case "/repos/org/site/git/blobs/" + fileSha:
          sourceRead = true;
          return respond({
            sha: fileSha,
            encoding: "base64",
            content: Buffer.from(source).toString("base64"),
          });
        case "/repos/org/site/git/blobs/" + sha: {
          const raw = manifest;
          return respond({
            sha,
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
  assert.deepEqual(await provider.discover(authenticated), [repo]);
  assert.deepEqual(await authorize(provider, authenticated, wanted), {
    ...repo,
    framework: "React",
    commit: sha,
    sourcePaths: ["App.tsx"],
    defaultBranch: "main",
    isPrivate: true,
    accountType: "Organization",
    repositorySelection: "selected",
  });
  assert.equal(sourceRead, true);
  assert.deepEqual(scoped, {
    repository_ids: [20],
    permissions: { contents: "read" },
  });
  assert.equal(ref, sha);
  const excerpts: string[] = [];
  await provider.inspect(authenticated, repo, {
    commit: sha,
    visit: (path, content) => excerpts.push(path + "=" + content),
  });
  assert.deepEqual(excerpts, ["App.tsx=" + source]);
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
  const sessions = new Map<string, typeof session>();
  let disconnected = "";
  const store: Store = {
    login: async (_, s, id) => {
      sessions.set(id, s);
    },
    session: async (id) => sessions.get(id),
    logout: async (id) => {
      sessions.delete(id);
    },
    disconnect: async (uid, id) => {
      disconnected = uid + "/" + id;
    },
    read: async () => ({ repositories: [repo], selected: [], revoked: false }),
    save: async (id) => {
      assert.equal(id, user.id);
      saved++;
    },
    delivery: async () => {
      sessions.clear();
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
  const raw = callback.headers
    .getSetCookie()
    .find((value) => value.startsWith("pp_session="))!;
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
  const deniedOrigin = await post("https://invalid.example");
  assert.equal(deniedOrigin.status, 403);
  assert.deepEqual(await deniedOrigin.json(), { error: 403 });
  assert.equal((await post(config.web)).status, 200);
  assert.equal(saved, 1);
  const remove = (body: object, origin = config.web) =>
    fetch(base + "/disconnect", {
      method: "POST",
      headers: { origin, cookie, "content-type": "application/json" },
      body: JSON.stringify(body),
    });
  assert.equal(
    (await remove({ repositoryId: "20" }, "https://invalid.example")).status,
    403,
  );
  assert.equal((await remove({})).status, 400);
  assert.equal((await remove({ repositoryId: "1".repeat(3000) })).status, 413);
  const compressed = await fetch(base + "/disconnect", {
    method: "POST",
    headers: {
      origin: config.web,
      cookie,
      "content-type": "application/json",
      "content-encoding": "gzip",
    },
    body: "{}",
  });
  assert.equal(compressed.status, 415);
  assert.equal(disconnected, "");
  assert.equal(
    (await remove({ repositoryId: "20", userId: "42" })).status,
    400,
  );
  assert.equal((await remove({ repositoryId: "20" })).status, 204);
  assert.equal(disconnected, "2/20");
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
    .getSetCookie()
    .find((value) => value.startsWith("pp_session="))!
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
