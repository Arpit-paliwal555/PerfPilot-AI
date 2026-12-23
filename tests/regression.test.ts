import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { requiredChecks } from "@perfpilot/shared";
import {
  eligible,
  pairSchema,
  safeLog,
  intact,
  testVerdict,
  regression,
} from "../apps/worker/src/regression";
import type { RegressionCheck } from "@perfpilot/shared";
import { processTests } from "../apps/worker/src/test-job";
import type { PrismaClient } from "@prisma/client";

test("gate requires twelve distinct passing checks and exit codes", () => {
  const checks: RegressionCheck[] = [];
  for (const variant of ["baseline", "candidate"] as const)
    for (const check of requiredChecks)
      checks.push({
        variant,
        check,
        ms: 1,
        detail: "fixture",
        command: "node --test",
        log: "safe summary",
        status: "passed",
        exit: 0,
      });
  assert.equal(eligible(checks), true);
  assert.equal(eligible(checks.slice(1)), false);
  for (const delta of [
    { status: "unsupported" as const },
    { status: "timed out" as const },
    { status: "infrastructure error" as const },
    { exit: null },
    { exit: 1 },
    { variant: "candidate" as const },
    { status: "failed" as const },
  ])
    assert.equal(
      eligible([{ ...checks[0]!, ...delta }, ...checks.slice(1)]),
      false,
    );
});
test("overlay paths exclude workflow files, secret files and traversal", () => {
  for (const path of [
    "../App.jsx",
    ".env",
    ".github/workflows/ci.yml",
    "package.json",
  ])
    assert.equal(
      pairSchema.safeParse({
        snapshot: { files: {}, framework: "React" },
        path,
        base: "0".repeat(64),
        digest: "1".repeat(64),
        line: 1,
        replacement: "YQ==",
      }).success,
      false,
    );
});
test("refused or timed-out access clears the pending credential reference and cannot run twice", async () => {
  const updates: unknown[] = [];
  let calls = 0;
  const db = {
    testRun: {
      updateMany: async ({ data }: { data: unknown }) => {
        updates.push(data);
        return { count: updates.length === 1 ? 1 : 0 };
      },
    },
  } as unknown as PrismaClient;
  const id = "c" + "x".repeat(24);
  const job = { id, data: { id } };
  const denied = async () => {
    calls++;
    throw new Error("timeout");
  };
  await assert.rejects(processTests(db, job, denied), /unavailable/);
  await processTests(db, job, denied);
  assert.equal(calls, 1);
  assert.deepEqual(updates[1], { status: "FAILED", reportRef: null });
  await assert.rejects(
    processTests(db, { id, data: { id, source: "invalid" } }, denied),
  );
});

test("TAP output must account for all tests and no skips", () => {
  const good =
    "# tests 2\n# pass 2\n# fail 0\n# cancelled 0\n# skipped 0\n# todo 0\n";
  assert.equal(testVerdict(good), 2);
  for (const summary of [
    "",
    "# pass 2",
    good + "# skipped 1",
    good.replace("skipped 0", "skipped 1"),
    good.replace("todo 0", "todo 1"),
    good.replace("pass 2", "pass 1"),
    good.replace("fail 0", "fail 1"),
  ])
    assert.equal(testVerdict(summary), 0);
});
test("digest, line and additional edits fail closed before execution", async () => {
  const hash = (s: string) => createHash("sha256").update(s).digest("hex");
  const original = "one\ntwo";
  const replacement = "one\nchanged";
  const pair = {
    path: "src/App.jsx",
    line: 2,
    base: hash(original),
    digest: hash(replacement),
    replacement: Buffer.from(replacement).toString("base64"),
    snapshot: {
      framework: "React" as const,
      files: { "src/App.jsx": Buffer.from(original).toString("base64") },
    },
  };
  assert.equal(intact(pair), true);
  for (const invalid of [
    { line: 1 },
    { digest: hash("wrong") },
    { base: hash("wrong") },
    {
      digest: hash("also\nchanged"),
      replacement: Buffer.from("also\nchanged").toString("base64"),
    },
  ]) {
    const result = await regression({ ...pair, ...invalid }, async () =>
      assert.fail("unexpected execution"),
    );
    assert.equal(result.checks[0]?.status, "failed");
    assert.equal(eligible(result.checks), false);
  }
});
test("only safe counts and known diagnostic labels reach dashboard logs", () => {
  assert.equal(
    safeLog(
      "lint",
      JSON.stringify([{ filePath: "private", errorCount: 3, warningCount: 1 }]),
      "",
    ),
    "Files 1 / Errors 3 / Warnings 1",
  );
  assert.equal(
    safeLog("project", "private\n# fail 1\n", "sensitive"),
    "# fail 1",
  );
  assert.equal(
    safeLog("build", "", "Module not found: private"),
    "Module resolution failed",
  );
});
