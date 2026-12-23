import { z } from "zod";
import { AccessError, detectFramework } from "./domain";
const sha = z.string().regex(/^[a-f0-9]{40}$/);
const entry = z.object({
  mode: z.string(),
  path: z.string(),
  sha,
  size: z.number().int().nonnegative().optional(),
});
type Entry = z.infer<typeof entry>;
const regular = (e: Entry) =>
  ["100644", "100755"].includes(e.mode) && !!e.size && e.size <= 262144;

// Only regular blobs at a pinned revision. Never follow symlinks or submodules.
export async function readProject(
  commit: string,
  get: (route: string, params: Record<string, string>) => Promise<unknown>,
  visit?: (path: string, source: string) => void,
) {
  const revision = z
    .object({ sha, tree: z.object({ sha }) })
    .parse(await get("commits/{commit_sha}", { commit_sha: commit }));
  if (revision.sha !== commit) throw new AccessError(403);
  async function list(tree: string) {
    const result = z
      .object({ truncated: z.literal(false), tree: z.array(entry) })
      .parse(await get("trees/{tree_sha}", { tree_sha: tree }));
    return result.tree;
  }
  async function read(file: Entry) {
    if (!regular(file)) throw new AccessError(422);
    const blob = z
      .object({
        sha,
        encoding: z.literal("base64"),
        content: z.string().max(400000),
      })
      .parse(await get("blobs/{file_sha}", { file_sha: file.sha }));
    const bytes = Buffer.from(blob.content, "base64");
    if (
      blob.sha !== file.sha ||
      bytes.length !== file.size ||
      bytes.includes(0)
    )
      throw new AccessError(422);
    return bytes.toString("utf8");
  }
  const root = await list(revision.tree.sha);
  const manifest = root.find((f) => f.path === "package.json");
  if (!manifest) throw new AccessError(422);
  const framework = detectFramework(await read(manifest));
  const sourcePaths: string[] = [];
  const src = root.find((f) => f.mode === "040000" && f.path === "src");
  const directories = [{ entries: root, prefix: "" }];
  if (src) directories.push({ entries: await list(src.sha), prefix: "src/" });
  if (framework === "Next.js") {
    for (const dir of directories.slice()) {
      for (const target of ["app", "pages"]) {
        const folder = dir.entries.find(
          (e) => e.path === target && e.mode === "040000",
        );
        if (folder)
          directories.push({
            entries: await list(folder.sha),
            prefix: dir.prefix + target + "/",
          });
      }
    }
  }
  for (const dir of directories) {
    for (const file of dir.entries) {
      if (sourcePaths.length >= 3) break;
      if (
        !/^(App|index|main|page|layout|_app)\.[jt]sx?$/.test(file.path) ||
        !regular(file)
      )
        continue;
      const source = await read(file);
      visit?.(dir.prefix + file.path, source);
      sourcePaths.push(dir.prefix + file.path);
    }
  }
  return { framework, sourcePaths };
}
