import { readFile, mkdir, writeFile } from "node:fs/promises";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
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
  for (const broken of [false, true]) {
    const text = broken
      ? candidate.source
          .replace("Reading list", "Changed title")
          .replace("function App() {", "function App() { throw Error();")
      : candidate.source;
    const result = await regression(
      {
        snapshot: { framework: "React", files },
        path,
        replacement: Buffer.from(text).toString("base64"),
      },
      async () => {},
    );
    const id = randomUUID();
    await writeFile(".audit-evidence/" + id + ".bin", sealReport(id, result));
    console.log(
      JSON.stringify({
        fixture: broken ? "negative control" : "priority patch",
        id,
        checks: result.checks,
      }),
    );
    assert.equal(eligible(result.checks), !broken);
    if (broken)
      assert.deepEqual(
        result.checks.map((c) => c.status),
        ["passed", "passed", "passed", "failed", "passed", "failed"],
      );
  }
}
run().catch((error) => {
  console.error(error.name, "Controlled regression check failed");
  process.exitCode = 1;
});
