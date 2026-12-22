import { z } from "zod";
import { createCipheriv, randomBytes } from "node:crypto";
import { gzipSync } from "node:zlib";
import { auditKey } from "@perfpilot/config/dist/audit";
const value = z.number().nonnegative();
const score = value.max(1);
const rules = {
  "image-delivery-insight": "Resize and compress oversized images",
  "render-blocking-insight":
    "Defer noncritical scripts and inline critical CSS",
  "network-dependency-tree-insight":
    "Shorten critical request chains and preload key resources",
  "unused-javascript": "Split bundles and defer unused modules",
  "legacy-javascript-insight": "Ship modern JavaScript to supported browsers",
  "bootup-time": "Reduce JavaScript parsing and execution time",
  "duplicated-javascript-insight": "Deduplicate modules across bundles",
};
export function parseReport(raw: unknown, target: string) {
  const report = z
    .object({
      requestedUrl: z.literal(target),
      finalDisplayedUrl: z.literal(target),
      lighthouseVersion: z.string().min(1),
      runtimeError: z.never().optional(),
      categories: z.object({ performance: z.object({ score }) }),
      audits: z.record(z.string(), z.unknown()),
    })
    .parse(raw);
  // A rendered HTTP error page can still produce valid paint timings.
  const requests = z
    .object({
      details: z.object({
        items: z.array(
          z.object({
            resourceType: z.string().optional(),
            url: z.string().optional(),
            statusCode: z.number().optional(),
          }),
        ),
      }),
    })
    .parse(report.audits["network-requests"]);
  const document = requests.details.items.find(
    (item) => item.resourceType === "Document",
  );
  if (
    document?.url !== target ||
    document.statusCode === undefined ||
    document.statusCode < 200 ||
    document.statusCode >= 300
  )
    throw new Error("Missing successful document response");
  const metric = (id: string) =>
    z
      .object({
        id: z.literal(id),
        numericValue: value,
        scoreDisplayMode: z.literal("numeric"),
        errorMessage: z.never().optional(),
      })
      .parse(report.audits[id]).numericValue;
  const metrics = {
    fcpMs: metric("first-contentful-paint"),
    lcpMs: metric("largest-contentful-paint"),
    speedIndexMs: metric("speed-index"),
    tbtMs: metric("total-blocking-time"),
    cls: metric("cumulative-layout-shift"),
  };
  const findings = Object.entries(rules).flatMap(([rule, advice]) => {
    const audit = z
      .object({
        id: z.literal(rule),
        score: score.nullable(),
        scoreDisplayMode: z.string(),
        metricSavings: z.record(z.string(), z.number()).optional(),
        details: z.object({ overallSavingsBytes: value.optional() }).optional(),
      })
      .safeParse(report.audits[rule]);
    if (!audit.success) return [];
    const a = audit.data;
    if (
      a.score === null ||
      a.score >= 1 ||
      !["binary", "numeric", "metricSavings"].includes(a.scoreDisplayMode)
    )
      return [];
    const bytes = a.details?.overallSavingsBytes;
    const lcp = a.metricSavings?.LCP;
    const evidence = [
      bytes ? Math.round(bytes) + " bytes potential savings" : "",
      lcp && lcp > 0 ? Math.round(lcp) + " ms potential LCP savings" : "",
    ].filter(Boolean);
    return [
      {
        rule,
        summary: advice + (evidence.length ? " · " + evidence.join(" · ") : ""),
        severity: a.score < 0.5 ? ("HIGH" as const) : ("MEDIUM" as const),
        status: "SUCCEEDED" as const,
      },
    ];
  });
  return {
    score: Math.round(report.categories.performance.score * 100),
    metrics,
    findings,
  };
}
export function sealReport(id: string, raw: unknown) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", auditKey(), iv);
  cipher.setAAD(Buffer.from(id));
  const encrypted = Buffer.concat([
    cipher.update(gzipSync(JSON.stringify(raw))),
    cipher.final(),
  ]);
  return Buffer.concat([iv, cipher.getAuthTag(), encrypted]);
}
