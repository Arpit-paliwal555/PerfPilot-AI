import { test } from "node:test";
import assert from "node:assert/strict";
import { compare, benchmark } from "../apps/worker/src/experiment";
import {
  requiredChecks,
  type Observation,
  type RegressionCheck,
} from "@perfpilot/shared";
import { isolatedPage } from "@perfpilot/config/dist/audit";

const series = (change: Partial<Observation> = {}) =>
  (
    [
      "baseline",
      "candidate",
      "candidate",
      "baseline",
      "baseline",
      "candidate",
    ] as const
  ).map((variant, i) => ({
    variant,
    ordinal: i + 1,
    score: 80,
    lcpMs: 2000,
    fcpMs: 1400,
    tbtMs: 120,
    cls: 0,
    speedIndexMs: 2200,
    ...(variant === "candidate" ? change : {}),
  }));
test("median direction, absolute and relative changes and zero denominators", () => {
  const rows = series({ lcpMs: 1700, score: 84 });
  rows[0]!.lcpMs = 2020;
  const result = compare(rows);
  assert.equal(result.conclusion, "Verified improvement");
  assert.deepEqual(
    result.comparison.find((x) => x.metric === "lcpMs"),
    {
      metric: "lcpMs",
      baseline: 2000,
      candidate: 1700,
      delta: -300,
      percent: -15,
      baselineRange: 20,
      candidateRange: 0,
      threshold: 150,
    },
  );
  assert.equal(
    result.comparison.find((x) => x.metric === "cls")?.percent,
    null,
  );
  assert.equal(
    compare(series({ score: 81 })).conclusion,
    "No meaningful change",
  );
  assert.equal(
    compare(series({ score: 89, cls: 0.04 })).conclusion,
    "Regression",
  );
});
test("incomplete, noisy or mismatched observations cannot establish a win", () => {
  const rows = series({ score: 85 });
  rows[0]!.tbtMs = 1500;
  for (const invalid of [
    rows,
    series().slice(1),
    series().reverse(),
    series({ tbtMs: NaN }),
  ])
    assert.equal(compare(invalid).conclusion, "Inconclusive");
});
const checks: RegressionCheck[] = (["baseline", "candidate"] as const).flatMap(
  (variant) =>
    requiredChecks.map((check) => ({
      variant,
      check,
      status: "passed" as const,
      ms: 10,
      exit: 0,
      command: "fixture",
      detail: "fixture",
      log: "fixture",
    })),
);
const builds = { baseline: Buffer.from("A"), candidate: Buffer.from("B") };
function report(formFactor = "mobile") {
  return {
    requestedUrl: isolatedPage,
    finalDisplayedUrl: isolatedPage,
    lighthouseVersion: "13.9.1",
    environment: { hostUserAgent: "Chrome/156.0" },
    configSettings: { formFactor, throttlingMethod: "simulate" },
    categories: { performance: { score: 0.9 } },
    audits: {
      "network-requests": {
        details: {
          items: [
            { resourceType: "Document", url: isolatedPage, statusCode: 200 },
          ],
        },
      },
      ...Object.fromEntries(
        [
          "first-contentful-paint",
          "largest-contentful-paint",
          "cumulative-layout-shift",
          "total-blocking-time",
          "speed-index",
        ].map((id) => [
          id,
          { id, numericValue: 1, scoreDisplayMode: "numeric" },
        ]),
      ),
    },
  };
}
const noop = async () => {};
test("no measurement is started for failed verification", async () => {
  let calls = 0;
  const r = await benchmark(checks.slice(1), builds, noop, noop, async () => {
    calls++;
    return report();
  });
  assert.equal(calls, 0);
  assert.equal(r.conclusion, "Verification failed");
});
test("matched order and artifact capture even when settings change", async () => {
  const order: string[] = [],
    saved: number[] = [];
  const r = await benchmark(
    checks,
    builds,
    noop,
    async (n) => {
      saved.push(n);
    },
    async (input) => {
      order.push(input.toString());
      return report(order.length === 4 ? "desktop" : "mobile");
    },
  );
  assert.equal(order.join(""), "ABBAAB");
  assert.deepEqual(saved, [1, 2, 3, 4, 5, 6]);
  assert.equal(r.conclusion, "Inconclusive");
  assert.deepEqual(r.comparison, []);
});
test("invalid documents keep their evidence and incomplete series are inconclusive", async () => {
  let calls = 0;
  const r = await benchmark(
    checks,
    builds,
    noop,
    async () => {
      calls++;
    },
    async () => ({
      ...report(),
      finalDisplayedUrl: "https://example.invalid/",
    }),
  );
  assert.equal(calls, 1);
  assert.equal(r.conclusion, "Inconclusive");
  const partial = await benchmark(checks, builds, noop, noop, async () => {
    if (calls++ === 1) return report();
    throw Error();
  });
  assert.equal(partial.samples.length, 1);
  assert.equal(partial.conclusion, "Inconclusive");
});
