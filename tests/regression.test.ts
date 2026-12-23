import { test } from "node:test";
import assert from "node:assert/strict";
import { eligible, pairSchema } from "../apps/worker/src/regression";
import type { RegressionCheck } from "@perfpilot/shared";
import { processTests } from "../apps/worker/src/test-job";
import type { PrismaClient } from "@prisma/client";

test("gate requires six distinct passing checks and exit codes", () => {
  const checks: RegressionCheck[] = [];
  for (const variant of ["baseline", "candidate"] as const)
    for (const check of ["project", "build", "smoke"] as const)
      checks.push({
        variant,
        check,
        ms: 1,
        detail: "fixture",
        status: "passed",
        exit: 0,
      });
  assert.equal(eligible(checks), true);
  assert.equal(eligible(checks.slice(1)), false);
  for (const delta of [
    { status: "missing" as const },
    { exit: null },
    { exit: 1 },
    { variant: "candidate" as const },
    { status: "blocked" as const },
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
