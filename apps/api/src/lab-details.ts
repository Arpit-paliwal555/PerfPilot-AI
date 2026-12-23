import type { LabDetails } from "@perfpilot/shared";
import { z } from "zod";
export function labDetails(raw: unknown): LabDetails {
  const report = z
    .object({
      lighthouseVersion: z.string(),
      audits: z.record(z.string(), z.unknown()),
    })
    .parse(raw);
  const items = z
    .object({
      details: z.object({
        items: z.array(
          z.object({
            transferSize: z.number().optional(),
            statusCode: z.number().optional(),
          }),
        ),
      }),
    })
    .parse(report.audits["network-requests"]).details.items;
  const checks = Object.entries(report.audits)
    .flatMap(([id, data]) => {
      const parsed = z
        .object({
          title: z.string(),
          score: z.number().nullable(),
          displayValue: z.string().optional(),
          scoreDisplayMode: z.string(),
        })
        .safeParse(data);
      if (
        !parsed.success ||
        parsed.data.scoreDisplayMode === "notApplicable" ||
        !/^[-a-z0-9]+$/.test(id)
      )
        return [];
      const a = parsed.data;
      const clean = (s: string) =>
        s.replace(/https?:[^\s]+/gi, "[resource]").slice(0, 180);
      return [
        {
          id,
          title: clean(a.title),
          score: a.score,
          value: clean(a.displayValue ?? ""),
        },
      ];
    })
    .sort((a, b) => (a.score ?? 2) - (b.score ?? 2));
  return {
    version: report.lighthouseVersion,
    requests: items.length,
    bytes: items.reduce((n, i) => n + Math.max(0, i.transferSize ?? 0), 0),
    missing: items.filter(
      (i) => !i.statusCode || i.statusCode < 0 || i.statusCode >= 400,
    ).length,
    checks,
  };
}
