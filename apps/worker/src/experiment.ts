import { createHash } from "node:crypto";
import { z } from "zod";
import {
  eligible,
  metricNames,
  type ExperimentSummary,
  type Comparison,
  type Observation,
  type Variant,
} from "@perfpilot/shared";
import { isolatedPage } from "@perfpilot/config/dist/audit";
import { isolated } from "./repository";
import { regression } from "./regression";
import { parseReport } from "./report";

const order: Variant[] = [
  "baseline",
  "candidate",
  "candidate",
  "baseline",
  "baseline",
  "candidate",
];
const floors = {
  score: 3,
  lcpMs: 150,
  fcpMs: 100,
  tbtMs: 50,
  cls: 0.02,
  speedIndexMs: 150,
};

export function compare(
  samples: Observation[],
): Pick<ExperimentSummary, "conclusion" | "reason" | "comparison"> {
  const insufficient = {
    conclusion: "Inconclusive" as const,
    reason: "Three complete matched pairs are required.",
    comparison: [],
  };
  if (
    samples.length !== order.length ||
    samples.some(
      (s, i) =>
        s.ordinal !== i + 1 ||
        s.variant !== order[i] ||
        metricNames.some((k) => !Number.isFinite(s[k]) || s[k] < 0) ||
        s.score > 100,
    )
  )
    return insufficient;
  const baseline = samples.filter((s) => s.variant === "baseline");
  const candidate = samples.filter((s) => s.variant === "candidate");
  function stats(values: number[]) {
    const [low, middle, high] = values.slice().sort((a, b) => a - b) as [
      number,
      number,
      number,
    ];
    return { median: middle, range: high - low };
  }
  const wins: string[] = [],
    losses: string[] = [],
    noise: string[] = [];
  const comparison: Comparison[] = metricNames.map((metric) => {
    const a = stats(baseline.map((x) => x[metric])),
      b = stats(candidate.map((x) => x[metric]));
    const delta = b.median - a.median;
    const threshold = Math.max(
      floors[metric],
      metric === "score" ? 0 : a.median * 0.05,
    );
    const direction = metric === "score" ? 1 : -1;
    const pairDeltas = baseline.map(
      (x, i) => (candidate[i]![metric] - x[metric]) * direction,
    );
    const spread = Math.max(a.range, b.range);
    if (
      spread > Math.max(2 * threshold, metric === "score" ? 0 : 0.15 * a.median)
    )
      noise.push(metric);
    else if (Math.abs(delta) >= threshold) {
      const sign = Math.sign(delta * direction);
      if (
        pairDeltas.filter((d) => d * sign >= threshold).length < 2 ||
        Math.abs(delta) < spread
      )
        noise.push(metric);
      else (sign > 0 ? wins : losses).push(metric);
    }
    return {
      metric,
      baseline: a.median,
      candidate: b.median,
      baselineRange: a.range,
      candidateRange: b.range,
      delta,
      percent: a.median === 0 ? null : (100 * delta) / a.median,
      threshold,
    };
  });
  if (losses.length)
    return {
      comparison,
      conclusion: "Regression",
      reason: "Regression budget exceeded on " + losses.join(", ") + ".",
    };
  if (noise.length)
    return {
      comparison,
      conclusion: "Inconclusive",
      reason:
        "Wide variation or inconsistent pairs on " + noise.join(", ") + ".",
    };
  if (wins.length)
    return {
      comparison,
      conclusion: "Verified improvement",
      reason:
        "Matched gains exceeded the budget on " +
        wins.join(", ") +
        " with no flagged regressions.",
    };
  return {
    comparison,
    conclusion: "No meaningful change",
    reason: "All median changes stayed below their practical thresholds.",
  };
}

export function observe(raw: unknown, ordinal: number) {
  const { metrics, score } = parseReport(raw, isolatedPage);
  const report = z
    .object({
      lighthouseVersion: z.string().regex(/^[\d.]+$/),
      environment: z.object({ hostUserAgent: z.string() }),
      configSettings: z
        .object({
          formFactor: z.enum(["mobile", "desktop"]),
          throttlingMethod: z.enum(["simulate", "devtools", "provided"]),
        })
        .passthrough(),
      audits: z.object({
        "network-requests": z.object({
          details: z.object({
            items: z.array(z.object({ statusCode: z.number().optional() })),
          }),
        }),
      }),
    })
    .parse(raw);
  const chrome =
    report.environment.hostUserAgent.match(/Chrome\/([\d.]+)/)?.[1];
  if (!chrome) throw new Error("Missing browser version");
  const environment = {
    lighthouse: report.lighthouseVersion,
    chrome,
    formFactor: report.configSettings.formFactor,
    throttling: report.configSettings.throttlingMethod,
    fingerprint: createHash("sha256")
      .update(
        JSON.stringify([
          report.lighthouseVersion,
          report.environment.hostUserAgent,
          report.configSettings,
        ]),
      )
      .digest("hex"),
    node: process.version,
    platform: process.platform + "/" + process.arch,
    cpus: 2,
    memoryMiB: 1536,
  };
  return {
    sample: { ...metrics, score, ordinal, variant: order[ordinal - 1]! },
    environment,
    incomplete: report.audits["network-requests"].details.items.some(
      (r) => !r.statusCode || r.statusCode < 0 || r.statusCode >= 400,
    ),
  };
}
type Save = (ordinal: number, variant: Variant, raw: unknown) => Promise<void>;
export async function benchmark(
  checks: ExperimentSummary["checks"],
  builds: Partial<Record<Variant, Buffer>>,
  verify: () => Promise<void>,
  save: Save,
  measure = async (assets: Buffer): Promise<unknown> =>
    JSON.parse((await isolated(assets)).toString()),
) {
  const summary: ExperimentSummary = {
    checks,
    samples: [],
    comparison: [],
    conclusion: "Verification failed",
    reason: "Both builds must pass every functional and quality check.",
  };
  if (!eligible(checks) || !builds.baseline || !builds.candidate)
    return summary;
  let mismatch = false,
    incomplete = false;
  for (const [i, variant] of order.entries()) {
    await verify();
    let raw: unknown;
    try {
      raw = await measure(builds[variant]!);
    } catch {
      return {
        ...summary,
        conclusion: "Inconclusive" as const,
        reason: "Lighthouse did not return a complete series.",
      };
    }
    await save(i + 1, variant, raw);
    try {
      const result = observe(raw, i + 1);
      summary.environment ??= result.environment;
      if (result.environment.fingerprint !== summary.environment.fingerprint)
        mismatch = true;
      incomplete ||= result.incomplete;
      summary.samples.push(result.sample);
    } catch {
      return {
        ...summary,
        conclusion: "Inconclusive" as const,
        reason:
          "A report was invalid or did not measure the expected document.",
      };
    }
  }
  if (mismatch || incomplete)
    return {
      ...summary,
      comparison: mismatch ? [] : compare(summary.samples).comparison,
      conclusion: "Inconclusive" as const,
      reason: mismatch
        ? "Browser or Lighthouse settings changed during measurement."
        : "One or more resources failed to load.",
    };
  return { ...summary, ...compare(summary.samples) };
}
export async function experiment(
  pair: Parameters<typeof regression>[0],
  verify: () => Promise<void>,
  save: Save,
) {
  const builds: Partial<Record<Variant, Buffer>> = {};
  const result = await regression(pair, verify, (variant, assets) => {
    builds[variant] = assets;
  });
  const summary = await benchmark(result.checks, builds, verify, save);
  return { summary, logs: result.logs };
}
