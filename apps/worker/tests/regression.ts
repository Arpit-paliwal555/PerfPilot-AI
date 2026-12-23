import { readFile, mkdir, writeFile } from "node:fs/promises";
import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { regression, eligible } from "../src/regression";
import { sealReport } from "../src/report";
import { options, apply, decide } from "../../api/src/ai/patch";

async function run() {
  const path = "src/main.jsx";
  const files: Record<string, string> = {};
  for (const file of [
    "package.json",
    "package-lock.json",
    "index.html",
    "tsconfig.json",
    "eslint.config.mjs",
    path,
    "public/widget.js",
    "tests/page.test.mjs",
  ]) {
    files[file] = (
      await readFile("tests/fixtures/regression/" + file)
    ).toString("base64");
  }
  const source = Buffer.from(files[path]!, "base64").toString();
  const rule = "unused-javascript";
  const line = source.split("\n").findIndex((l) => l.includes("<script")) + 1;
  const ctx = options(
    {
      finalUrl: "https://fixture.test/",
      audits: {
        [rule]: {
          id: rule,
          score: 0,
          details: {
            items: [
              { url: "https://fixture.test/widget.js", wastedBytes: 1000 },
            ],
          },
        },
        "total-blocking-time": { id: "total-blocking-time", numericValue: 400 },
      },
    },
    rule,
    [{ path, source }],
    {
      commit: "fixture",
      findingId: "fixture",
      rule,
      references: [{ path, start: line, end: line }],
    },
    "fixture",
    "fixture",
    false,
  );
  const { edit } = decide(
    {
      choice: "E0",
      explanation: "The widget competes for resources.",
      impact: "Rendering could start earlier.",
    },
    ctx.edits,
  );
  const candidate = apply({ path, source }, edit, ctx.edits);
  await mkdir(".audit-evidence", { recursive: true });
  for (const broken of ["positive", "failed build", "broken interaction"]) {
    const text = candidate.source;
    const snapshot = { ...files };
    if (broken !== "positive") {
      const action =
        broken === "failed build"
          ? "throw Error()"
          : 'return code.replace("setOpen(!open)","setOpen(false)")';
      snapshot["vite.config.mjs"] = Buffer.from(
        'export default {plugins:[{name:"negative-control",enforce:"pre",transform(code,id){if(id.endsWith("main.jsx")&&code.includes("fetchPriority")){' +
          action +
          "}}}]}",
      ).toString("base64");
    }
    const result = await regression(
      {
        snapshot: { framework: "React", files: snapshot },
        path,
        base: edit.base,
        digest: createHash("sha256").update(text).digest("hex"),
        line: edit.line,
        replacement: Buffer.from(text).toString("base64"),
      },
      async () => {},
    );
    const id = randomUUID();
    await writeFile(".audit-evidence/" + id + ".bin", sealReport(id, result));
    console.log(
      JSON.stringify({
        fixture: broken,
        id,
        checks: result.checks.map((c) => [
          c.check,
          c.status,
          c.exit,
          c.status === "passed" ? "" : c.log,
        ]),
      }),
    );
    assert.equal(eligible(result.checks), broken === "positive");
    assert.ok(result.checks.slice(0, 6).every((c) => c.status === "passed"));
    if (broken === "failed build")
      assert.deepEqual(
        result.checks.slice(6).map((c) => c.status),
        ["passed", "passed", "passed", "passed", "failed", "unsupported"],
      );
    if (broken === "broken interaction")
      assert.equal(result.checks.at(-1)?.status, "timed out");
  }
}
run().catch((error) => {
  console.error(error.name, "Controlled regression check failed");
  process.exitCode = 1;
});
