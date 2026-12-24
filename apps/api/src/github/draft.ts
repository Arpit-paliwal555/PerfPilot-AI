import { createHash } from "node:crypto";
import { z } from "zod";
import { AccessError, type Provider } from "./domain";
import type { DraftPreview } from "@perfpilot/shared";

const sha = z.string().regex(/^[a-f0-9]{40}$/);
const object = z.object({ sha });
const pull = z.object({
  id: z.number().int().positive().safe(),
  number: z.number().int().positive(),
  draft: z.literal(true),
  state: z.literal("open"),
  head: z.object({ sha, ref: z.string(), repo: z.object({ id: z.number() }) }),
  base: z.object({ ref: z.string(), sha }),
});
export type Submission = {
  preview: DraftPreview;
  repoId: string;
  branch: string;
  parent: string;
  path: string;
  source: string;
  original: string;
  head: string | null;
  guard: () => Promise<void>;
  save: (sha: string) => Promise<void>;
};
export async function sendDraft(
  request: NonNullable<Provider["draftRequest"]>,
  token: string,
  input: Submission,
) {
  const { preview, repoId, branch, parent, path, source, guard, save } = input;
  if (!/^perfpilot\/[a-zA-Z0-9-]+$/.test(branch) || branch === preview.base)
    throw new AccessError(422);
  const [owner, repo] = preview.repository.split("/");
  const call = (route: string, params: Record<string, unknown> = {}) =>
    request(token, route.replace(" /", " /repos/{owner}/{repo}/"), {
      owner,
      repo,
      ...params,
    });
  await guard();
  let head = input.head;
  if (!head) {
    const commit = z
      .object({ tree: object })
      .parse(
        await call("GET /git/commits/{commit_sha}", { commit_sha: parent }),
      );
    const entries = z
      .object({
        truncated: z.literal(false),
        tree: z.array(object.extend({ path: z.string(), mode: z.string() })),
      })
      .parse(
        await call("GET /git/trees/{tree_sha}", {
          tree_sha: commit.tree.sha,
          recursive: "1",
        }),
      );
    const file = entries.tree.find((item) => item.path === path);
    const blob = createHash("sha1")
      .update(
        "blob " + Buffer.byteLength(input.original) + "\0" + input.original,
      )
      .digest("hex");
    if (!file || file.sha !== blob || !["100644", "100755"].includes(file.mode))
      throw new AccessError(422);
    const tree = object.parse(
      await call("POST /git/trees", {
        base_tree: commit.tree.sha,
        tree: [{ path, mode: file.mode, type: "blob", content: source }],
      }),
    );
    head = object.parse(
      await call("POST /git/commits", {
        message: preview.title,
        tree: tree.sha,
        parents: [parent],
      }),
    ).sha;
    await save(head);
  }
  const reference = "heads/" + branch;
  async function checkHead() {
    const ref = z
      .object({ object })
      .parse(await call("GET /git/ref/{ref}", { ref: reference }));
    if (ref.object.sha !== head) throw new AccessError(422);
  }
  const list = () =>
    call("GET /pulls", {
      head: owner + ":" + branch,
      state: "all",
      per_page: 2,
    });
  const existing = z
    .array(z.unknown())
    .max(1)
    .parse(await list());
  let result = existing[0];
  if (!existing.length) {
    await guard();
    try {
      await call("POST /git/refs", { ref: "refs/" + reference, sha: head });
    } catch (e) {
      if (!(e instanceof AccessError && e.status === 422)) throw e;
    }
    await guard();
    await checkHead();
    result = await call("POST /pulls", {
      title: preview.title,
      body: preview.body,
      head: branch,
      base: preview.base,
      draft: true,
    });
  }
  const pr = pull.parse(result);
  if (
    pr.head.ref !== branch ||
    String(pr.head.repo.id) !== repoId ||
    pr.head.sha !== head ||
    pr.base.ref !== preview.base ||
    pr.base.sha !== parent
  )
    throw new AccessError(422);
  return {
    githubId: String(pr.id),
    number: pr.number,
    url: "https://github.com/" + preview.repository + "/pull/" + pr.number,
  };
}
