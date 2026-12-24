import assert from "node:assert/strict";
import { randomUUID, createHash } from "node:crypto";
import { z } from "zod";
import {
  apiClient,
  investigate,
  plan,
  optimize,
  optimizerConfig,
} from "../../api/src/ai/agent";
import { evidence, validate } from "../../api/src/ai/evidence";
import { options, apply, decide } from "../../api/src/ai/patch";
import { head, commit, path, files, snapshot, load, save } from "./atlas";
import { experiment, observe } from "../src/experiment";
import { parseReport } from "../src/report";
import { isolatedPage } from "@perfpilot/config/dist/audit";
import { verifiedEvidence } from "../../api/src/publication";
const id = randomUUID();
let stage = "baseline";
async function run() {
  const audit = z.string().uuid().parse(process.argv[2]);
  const { raw } = z
    .object({ commit: z.literal(commit), raw: z.unknown() })
    .parse(await load(audit));
  z.object({ commit: z.literal(commit) }).parse(await load(audit, "-passed"));
  const rule = "render-blocking-insight";
  assert.ok(
    !observe(raw, 1).incomplete &&
      parseReport(raw, isolatedPage).findings.some((f) => f.rule === rule),
  );
  const source = Buffer.from(files[path]!, "base64").toString();
  const sources = [{ path, source }];
  const context = evidence(raw, rule, sources);
  assert.ok(context.candidates.some((c) => c.match));
  const finding = audit + "-" + rule;
  const config = plan(context);
  console.log({ id, audit, commit, config, context });
  stage = "investigation";
  const result = await investigate(context, apiClient());
  await save(id + "-analysis", { audit, commit, config, result });
  console.log({ input: result.inputTokens, output: result.outputTokens });
  const analysis = validate(result.output, context, finding, commit, rule);
  const { edits } = options(
    raw,
    rule,
    sources,
    analysis,
    commit,
    finding,
    true,
  );
  assert.ok(edits.length);
  stage = "planning";
  const proposal = await optimize(context.observed, edits);
  await save(id + "-plan", { optimizerConfig, proposal });
  console.log({ input: proposal.inputTokens, output: proposal.outputTokens });
  const { edit } = decide(proposal.output, edits);
  const candidate = apply({ path, source }, edit, edits);
  assert.equal(edit.recipe, "defer");
  await save(id + "-edit", { analysis, edit, commit });
  console.log({
    path,
    line: edit.line,
    before: edit.before,
    after: edit.after,
  });
  stage = "verification";
  const reports: unknown[] = [];
  const resultPair = await experiment(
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
      reports.push(r);
    },
  );
  await save(id, resultPair);
  const { summary } = resultPair;
  console.log(summary.conclusion, summary.reason, summary.comparison);
  assert.equal(reports.length, 6);
  assert.deepEqual(
    reports.map((r, i) => observe(r, i + 1).sample),
    summary.samples,
  );
  if (summary.conclusion === "Verified improvement")
    assert.ok(verifiedEvidence(summary, reports.length));
}
run().catch(async (e) => {
  const failure = {
    id,
    stage,
    name: e.name,
    status: e.status,
    code:
      typeof e.code === "string" && /^[a-z_]+$/.test(e.code)
        ? e.code
        : undefined,
  };
  console.error(failure);
  process.exitCode = 1;
  await save(id + "-failure", failure);
});
