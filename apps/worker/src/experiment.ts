import { createHash } from "node:crypto";
import { z } from "zod";
import {
  eligible,
  compare,
  measurementOrder as order,
  type ExperimentSummary,
  type Variant,
} from "@perfpilot/shared";
import { isolatedPage } from "@perfpilot/config/dist/audit";
import { isolated } from "./repository";
import { regression } from "./regression";
import { parseReport } from "./report";

export { compare } from "@perfpilot/shared";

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
