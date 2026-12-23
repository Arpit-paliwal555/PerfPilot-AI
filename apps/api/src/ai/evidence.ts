import { createDecipheriv } from "node:crypto";
import { gunzipSync } from "node:zlib";
import { auditKey } from "@perfpilot/config/dist/audit";
import type { Investigation } from "@perfpilot/shared";
import { z } from "zod";

export class EvidenceError extends Error {
  constructor() {
    super("Invalid investigation evidence");
    this.name = "EvidenceError";
  }
}
const rules: Record<string, [string, string, RegExp]> = {
  "image-delivery-insight": [
    "largest-contentful-paint",
    "LCP",
    /<(?:img|Image|picture)\b|backgroundImage/,
  ],
  "unused-javascript": [
    "total-blocking-time",
    "TBT",
    /^\s*import\b|import\(|require\(|<script\b/i,
  ],
  "bootup-time": [
    "total-blocking-time",
    "TBT",
    /^\s*import\b|import\(|require\(|<script\b/i,
  ],
  "render-blocking-insight": [
    "first-contentful-paint",
    "FCP",
    /<(?:link|script)\b|@import|import .*\.css/i,
  ],
};
export function openReport(id: string, bytes: Uint8Array) {
  const d = createDecipheriv("aes-256-gcm", auditKey(), bytes.slice(0, 12));
  d.setAAD(Buffer.from(id));
  d.setAuthTag(bytes.slice(12, 28));
  const compressed = Buffer.concat([d.update(bytes.slice(28)), d.final()]);
  return JSON.parse(
    gunzipSync(compressed, { maxOutputLength: 16 * 1024 * 1024 }).toString(),
  ) as unknown;
}
export type Source = { path: string; source: string };
const sensitive =
  /secret|token|password|authorization|api[_-]?key|private.key|https?:|[\w-]{32,}|@.*\.|ignore previous|system prompt/i;
// Only pass a bounded tag attribute or import expression, never adjacent
// comments, query strings, inline credentials or unrelated statements.
function excerpt(line: string, rule: string) {
  if (
    line.length > 300 ||
    sensitive.test(line) ||
    /\/\/|\/\*|<!--|[?#]/.test(line)
  )
    return;
  const image = rule === "image-delivery-insight";
  const css = rule === "render-blocking-insight";
  const tag = line.match(/<(img|Image|script|link)\b([^<>]*)/);
  if (tag) {
    const name = tag[1];
    if (
      image
        ? name !== "img" && name !== "Image"
        : name !== "script" && !(css && name === "link")
    )
      return;
    const attr = name === "link" ? "href" : "src";
    const literal = tag[2]?.match(/\s(src|href)\s*=\s*["']([\w./@-]+)["']/);
    if (literal?.[1] !== attr) return;
    return {
      text: "<" + name + " " + literal[0].trim() + ">",
      resource: literal[2]!,
    };
  }
  if (image) {
    const url = line.match(/backgroundImage\s*:\s*["']url\(([\w./-]+)\)["']/);
    if (url) return { text: url[0], resource: url[1]! };
    return;
  }
  const imported = line.match(
    /(?:^\s*(?:@?import\s+(?:[\w*{},\s]+?\s+from\s+)?)|\b(?:import|require)\(\s*)["']([\w./@-]+)["']\)?/,
  );
  if (!imported || (css && !imported[1]!.endsWith(".css"))) return;
  return { text: imported[0].trim(), resource: imported[1]! };
}
export function evidence(raw: unknown, rule: string, files: Source[]) {
  const spec = rules[rule];
  if (!spec) throw new EvidenceError();
  const [key, metric, pattern] = spec;
  const { audits } = z
    .object({ audits: z.record(z.string(), z.unknown()) })
    .parse(raw);
  const audit = z
    .object({
      id: z.literal(rule),
      score: z.number().min(0).lt(1),
      details: z.unknown(),
    })
    .parse(audits[rule]);
  const timing = z
    .object({ id: z.literal(key), numericValue: z.number().nonnegative() })
    .parse(audits[key]);
  const assets = new Set<string>();
  function scan(v: unknown, depth = 0) {
    if (!v || typeof v !== "object" || depth > 9 || assets.size >= 30) return;
    for (const [k, item] of Object.entries(v)) {
      if (k === "url" && typeof item === "string") {
        const name = URL.parse(item)?.pathname.split("/").pop();
        if (name && /^[\w.-]{3,90}$/.test(name)) assets.add(name);
      } else scan(item, depth + 1);
    }
  }
  scan(audit.details);
  const candidates = files
    .flatMap(({ path, source }) =>
      source.split(/\r\n|[\r\n\u2028\u2029]/).flatMap((line, i) => {
        if (
          line.length > 300 ||
          sensitive.test(line) ||
          !pattern.test(line) ||
          /^\s*(\/\/|\/\*|\*)/.test(line)
        )
          return [];
        const snippet = excerpt(line, rule);
        if (!snippet) return [];
        const match = assets.has(snippet.resource.split("/").at(-1)!);
        return [{ path, start: i + 1, end: i + 1, text: snippet.text, match }];
      }),
    )
    .sort((a, b) => Number(b.match) - Number(a.match))
    .slice(0, 10);
  const observed =
    rule +
    " scored " +
    audit.score +
    " out of 1. Lab " +
    metric +
    " was " +
    Math.round(timing.numericValue) +
    " ms.";
  return { metric, observed, candidates };
}
export type Evidence = ReturnType<typeof evidence>;
export const answer = z.strictObject({
  references: z.array(z.string()),
  confidence: z.enum(["low", "medium"]),
  priority: z.enum(["low", "medium", "high"]),
  hypothesis: z.string(),
  benefit: z.string(),
  fix: z.string(),
  risks: z.string(),
  validation: z.string(),
});
export function validate(
  raw: unknown,
  context: Evidence,
  findingId: string,
  commit: string,
  rule: string,
): Investigation {
  const { references, confidence, ...text } = answer.parse(raw);
  for (const phrase of [
    text.hypothesis,
    text.benefit,
    text.fix,
    text.risks,
    text.validation,
  ]) {
    // Only the server emits identifiers, paths, locations and quantitative claims.
    if (
      !/^[A-Za-z][A-Za-z ,;()'-]{3,359}\.?$/.test(phrase) ||
      sensitive.test(phrase) ||
      /\b(proven|proved|confirmed|certainly|definitely|guaranteed|line|lines|file|files)\b/i.test(
        phrase,
      )
    )
      throw new EvidenceError();
  }
  if (!/\b(may|might|could|possibly|likely|suggests?)\b/i.test(text.hypothesis))
    throw new EvidenceError();
  if (new Set(references).size !== references.length || references.length > 4)
    throw new EvidenceError();
  const chosen = references.map((ref) => {
    const i = context.candidates.findIndex((_, n) => ref === "S" + n);
    const item = context.candidates[i];
    if (!item) throw new EvidenceError();
    return item;
  });
  const matched = chosen.some((c) => c.match);
  return {
    findingId,
    rule,
    commit,
    metric: context.metric,
    observed: context.observed,
    ...text,
    references: chosen.map(({ path, start, end }) => ({ path, start, end })),
    confidence: matched ? confidence : "low",
    uncertainty: !chosen.length
      ? "No source link established. This is an audit-only hypothesis."
      : matched
        ? "A resource name matches. Deployment identity and causality remain unverified."
        : "Only a code pattern matches. The deployed resource could not be linked.",
  };
}
