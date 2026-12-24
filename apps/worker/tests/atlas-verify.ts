import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { z } from "zod";
import {
  metricNames,
  compare,
  eligible,
  type ExperimentSummary,
} from "@perfpilot/shared";
import { openReport } from "../../api/src/ai/evidence";
import { observe } from "../src/experiment";

// Reopen the six sealed JSON reports, independently check order, medians,
// ranges and deltas, then apply the platform decision rules unchanged.
async function verify() {
  const id = z.string().uuid().parse(process.argv[2]);
  async function read(key: string) {
    return openReport(key, await readFile(".audit-evidence/" + key + ".bin"));
  }
  const { summary } = (await read(id)) as { summary: ExperimentSummary };
  assert.ok(eligible(summary.checks));
  const order = [
    "baseline",
    "candidate",
    "candidate",
    "baseline",
    "baseline",
    "candidate",
  ];
  const samples: ExperimentSummary["samples"] = [];
  for (const [i, variant] of order.entries()) {
    const { sample, incomplete, environment } = observe(
      await read(id + "-" + (i + 1) + "-" + variant),
      i + 1,
    );
    assert.equal(environment.fingerprint, summary.environment?.fingerprint);
    assert.equal(sample.variant, variant);
    assert.ok(!incomplete);
    samples.push(sample);
  }
  assert.deepEqual(samples, summary.samples);
  for (const metric of metricNames) {
    const values: number[] = samples.map((s) => s[metric]);
    const stats = (indices: number[]) => {
      const v = indices.map((i) => values[i]!);
      const lo = Math.min(...v),
        hi = Math.max(...v);
      return {
        median: v.find(
          (n) =>
            v.filter((x) => x <= n).length >= 2 &&
            v.filter((x) => x >= n).length >= 2,
        )!,
        range: hi - lo,
      };
    };
    const a = stats([0, 3, 4]),
      b = stats([1, 2, 5]);
    const row = summary.comparison.find((r) => r.metric === metric)!;
    assert.deepEqual(
      [a.median, b.median, b.median - a.median, a.range, b.range],
      [
        row.baseline,
        row.candidate,
        row.delta,
        row.baselineRange,
        row.candidateRange,
      ],
    );
    console.log(metric, values, a, b);
  }
  assert.equal(compare(samples).conclusion, summary.conclusion);
  console.log(id, summary.conclusion, summary.reason);
}
verify().catch(() => {
  console.error("Evidence missing or inconsistent");
  process.exitCode = 1;
});
