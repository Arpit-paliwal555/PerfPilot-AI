import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { sendDraft, type Submission } from "../apps/api/src/github/draft";
import { approval } from "../apps/api/src/publication";
import { AccessError } from "../apps/api/src/github/domain";

const parent = "a".repeat(40),
  head = "b".repeat(40),
  branch = "perfpilot/fixture";
const input: Submission = {
  preview: {
    before: "before",
    after: "after",
    repository: "example/site",
    base: "main",
    title: "test",
    body: "fixture",
    digest: "a".repeat(64),
    experimentId: "fixture",
  },
  repoId: "1",
  branch,
  parent,
  path: "src/main.tsx",
  source: "after",
  original: "before",
  head: null,
  guard: async () => {},
  save: async (sha) => {
    assert.equal(sha, head);
  },
};
const pr = {
  draft: true,
  state: "open",
  head: { ref: branch, sha: head, repo: { id: 1 } },
  base: { ref: "main", sha: parent },
  number: 2,
  id: 3,
};
test("requires explicit approval and rejects browser-supplied branch overrides", () => {
  const valid = {
    findingId: "c" + "a".repeat(24),
    digest: input.preview.digest,
    approveBranchAndDraft: true,
  };
  assert.ok(approval.safeParse(valid).success);
  for (const extra of [
    { approveBranchAndDraft: false },
    { branch: "main" },
    { digest: "bad" },
  ])
    assert.ok(!approval.safeParse({ ...valid, ...extra }).success);
});
test("creates a single-file child commit and draft without updating existing refs", async () => {
  const calls: string[] = [];
  const result = await sendDraft(
    async (_, route, params) => {
      const key = route.replace("/repos/{owner}/{repo}/", "");
      calls.push(key);
      switch (key) {
        case "GET git/commits/{commit_sha}":
          return { tree: { sha: parent } };
        case "GET git/trees/{tree_sha}":
          return {
            truncated: false,
            tree: [
              {
                mode: "100755",
                path: input.path,
                sha: createHash("sha1").update("blob 6\0before").digest("hex"),
              },
            ],
          };
        case "POST git/trees":
          assert.deepEqual(params?.tree, [
            {
              mode: "100755",
              path: input.path,
              type: "blob",
              content: "after",
            },
          ]);
          return { sha: head };
        case "POST git/commits":
          assert.deepEqual(params?.parents, [parent]);
          return { sha: head };
        case "GET pulls":
          return [];
        case "POST git/refs":
          assert.equal(params?.ref, "refs/heads/" + branch);
          return {};
        case "GET git/ref/{ref}":
          return { object: { sha: head } };
        case "POST pulls":
          assert.equal(params?.draft, true);
          return pr;
        default:
          throw Error("Unexpected request");
      }
    },
    "fixture",
    input,
  );
  assert.equal(result.url, "https://github.com/example/site/pull/2");
  assert.equal(calls.length, 8);
});
test("reconciles a lost response but refuses closed or mismatched drafts", async () => {
  const retry = { ...input, head };
  const saved = await sendDraft(
    async (_, route) => {
      assert.match(route, /^GET .*pulls$/);
      return [pr];
    },
    "fixture",
    retry,
  );
  assert.equal(saved.number, 2);
  for (const value of [
    { ...pr, state: "closed" },
    { ...pr, draft: false },
    { ...pr, head: { ...pr.head, sha: parent } },
  ])
    await assert.rejects(sendDraft(async () => [value], "fixture", retry));
});
test("revocation, ref collision and upstream denial block PR writes", async () => {
  for (const failure of ["guard", "collision", "denied"]) {
    let writes = 0;
    await assert.rejects(
      sendDraft(
        async (_, route) => {
          if (route.endsWith("/pulls") && route.startsWith("GET")) return [];
          if (route.endsWith("/git/refs"))
            throw new AccessError(failure === "denied" ? 403 : 422);
          if (route.includes("/git/ref/")) return { object: { sha: parent } };
          writes++;
          throw Error();
        },
        "fixture",
        {
          ...input,
          head,
          guard: async () => {
            if (failure === "guard") throw new AccessError(403);
          },
        },
      ),
      AccessError,
    );
    assert.equal(writes, 0);
  }
});
