import assert from "node:assert/strict";
import { randomUUID, createHash } from "node:crypto";
import { z } from "zod";
import { options, apply } from "../../api/src/ai/patch";
import { head, commit, path, files, snapshot, load, save } from "./atlas";
import { experiment, observe } from "../src/experiment";
import { eligible } from "@perfpilot/shared";

async function run() {
  const audit = z.string().uuid().parse(process.argv[2]);
  const { raw } = z
    .object({ commit: z.literal(commit), raw: z.unknown() })
    .parse(await load(audit));
  z.object({ commit: z.literal(commit) }).parse(await load(audit, "-passed"));
  assert.ok(!observe(raw, 1).incomplete);
  const source = Buffer.from(files[path]!, "base64").toString();
  const rule = "render-blocking-insight";
  const citation = {
    commit,
    rule,
    findingId: "manual-" + audit,
    references: [{ path, start: 7, end: 7 }],
  };
  const { edits } = options(
    raw,
    rule,
    [{ path, source }],
    citation,
    commit,
    citation.findingId,
    true,
  );
  assert.equal(edits.length, 1);
  const edit = edits[0]!;
  assert.equal(edit.recipe, "defer");
  assert.equal(edit.before.trim(), '<script src="/regions.js"></script>');
  const candidate = apply({ path, source }, edit, edits);
  assert.equal(apply(candidate, edit, edits, true).source, source);
  const id = randomUUID();
  console.log({ id, commit, edit });
  const result = await experiment(
    {
      snapshot,
      path,
      base: edit.base,
      line: edit.line,
      digest: createHash("sha256").update(candidate.source).digest("hex"),
      replacement: Buffer.from(candidate.source).toString("base64"),
    },
    async () => {
      assert.equal(head(), commit);
    },
    async (n, v, r) => {
      await save(id + "-" + n + "-" + v, r);
      console.log(n, v);
    },
  );
  await save(id, { ...result, origin: "manual", audit, citation, edit });
  console.log(
    result.summary.checks.map((c) => [c.variant, c.check, c.status, c.detail]),
    result.summary.conclusion,
    result.summary.reason,
  );
  assert.ok(eligible(result.summary.checks));
  assert.equal(result.summary.samples.length, 6);
}
run().catch((e) => {
  console.error(e.name, "Manual run stopped");
  process.exitCode = 1;
});
