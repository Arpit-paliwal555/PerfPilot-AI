import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { dependencies } from "../apps/worker/src/repository";
import { readSnapshot } from "../apps/api/src/github/source";
import { auditRequest } from "../apps/api/src/audits";
import { labDetails } from "../apps/api/src/lab-details";

test("build requests cannot inject commands or mix URL and repository input", () => {
  const body = { mode: "repository", repositoryId: "45" };
  assert.deepEqual(auditRequest.parse(body), body);
  for (const extra of [
    { target: "http://localhost/" },
    { command: "npm start" },
    { commit: "a".repeat(40) },
    { repositoryId: "../bad" },
  ])
    assert.throws(() => auditRequest.parse({ ...body, ...extra }));
});
test("offline package staging accepts verified registry metadata only", () => {
  const npm = {
    resolved: "https://registry.npmjs.org/vite/-/vite-7.0.0.tgz",
    integrity: "sha512-" + "a".repeat(86) + "==",
  };
  function parse(extra: object = {}, path = "node_modules/vite") {
    const packages = { [path]: { ...npm, ...extra } };
    return dependencies({
      framework: "React",
      files: {
        "package-lock.json": Buffer.from(
          JSON.stringify({ lockfileVersion: 3, packages }),
        ).toString("base64"),
      },
    });
  }
  assert.equal(parse().length, 1);
  assert.equal(parse({ os: ["win32"] }).length, 0);
  for (const url of [
    "http://registry.npmjs.org/vite/-/v.tgz",
    "https://127.0.0.1/x.tgz",
    "file:/host",
    "https://evil.test/p.tgz",
    "https://user@registry.npmjs.org/vite/-/v.tgz",
  ])
    assert.throws(() => parse({ resolved: url }));
  assert.throws(() => parse({ integrity: "" }));
  assert.throws(() => parse({}, "node_modules/../../etc"));
});
test("pinned snapshots ignore secrets and symlinks, and reject tampered blob bytes", async () => {
  const commit = "a".repeat(40);
  const sha = createHash("sha1").update("blob 2\0{}").digest("hex");
  const entry = { mode: "100644", size: 2, sha };
  const tree = [
    { ...entry, path: "package-lock.json" },
    { ...entry, path: "src/.env" },
    { ...entry, path: "src/../foo" },
    { ...entry, path: "public/test", mode: "120000" },
    { ...entry, path: ".npmrc" },
  ];
  let body = "{}";
  const get = async (path: string) =>
    path.startsWith("commits")
      ? { sha: commit, tree: { sha } }
      : path.startsWith("trees")
        ? { truncated: false, tree }
        : {
            sha,
            encoding: "base64",
            content: Buffer.from(body).toString("base64"),
          };
  assert.deepEqual(Object.keys(await readSnapshot(commit, get)), [
    "package-lock.json",
  ]);
  body = "[]";
  await assert.rejects(readSnapshot(commit, get));
});
test("diagnostics omit untrusted HTML and privileged report fields", () => {
  const view = labDetails({
    lighthouseVersion: "fixture",
    audits: {
      "network-requests": {
        details: {
          items: [{ statusCode: 404, url: "secret", transferSize: 4 }],
        },
      },
      "unused-javascript": {
        title: "Unused",
        score: 0,
        scoreDisplayMode: "numeric",
        displayValue: "https://private.test/secret",
        details: { html: "secret" },
      },
    },
  });
  assert.equal(view.missing, 1);
  assert.equal(view.bytes, 4);
  assert.doesNotMatch(JSON.stringify(view), /secret/);
});
