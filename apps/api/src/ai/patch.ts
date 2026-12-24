import { atlasPatch } from "@perfpilot/config/dist/atlas";
import ts from "typescript";
import { createHash } from "node:crypto";
import { z } from "zod";
import type { Source } from "./evidence";
import { evidence } from "./evidence";
import { AccessError } from "../github/domain";

const recipes = {
  image: {
    plan: "Enable the Next.js image optimizer for this local image.",
    risk: "Medium. Confirm the deployment serves the image optimizer and compare visual quality.",
  },
  priority: {
    plan: "Lower the fetch priority of this asynchronous script.",
    risk: "Low. The browser may ignore the hint. Check startup interactions and script readiness.",
  },
  defer: {
    plan: "Defer the external head script until parsing finishes.",
    risk: "Medium. Verify execution order, initialization and DOM timing before use.",
  },
};
export const proposal = z.strictObject({
  choice: z.string(),
  explanation: z.string(),
  impact: z.string(),
});
export type Edit = {
  path: string;
  line: number;
  before: string;
  after: string;
  base: string;
  recipe: keyof typeof recipes;
};
export function reject(): never {
  throw new AccessError(422);
}
const hash = (s: string) => createHash("sha256").update(s).digest("hex");

function parse(path: string, source: string) {
  if (
    !/^(?:src\/)?(?:(?:app|pages)\/)?(?:App|layout|page|index|main|_app)\.[jt]sx?$/.test(
      path,
    ) ||
    !source ||
    Buffer.byteLength(source) > 262144 ||
    /[\0\uFFFD\u2028\u2029]|\r(?!\n)/.test(source)
  )
    reject();
  const file = ts.createSourceFile(
    path,
    source,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  if (
    (file as ts.SourceFile & { parseDiagnostics: readonly ts.Diagnostic[] })
      .parseDiagnostics.length
  )
    reject();
  return file;
}

function measured(raw: unknown, rule: string, src: string) {
  const report = z
    .object({ finalUrl: z.string(), audits: z.record(z.string(), z.unknown()) })
    .parse(raw);
  const base = URL.parse(report.finalUrl);
  if (!base || !["https:", "http:"].includes(base.protocol)) return false;
  const target = new URL(src, base).href;
  const diagnostic = z
    .object({ details: z.object({ items: z.array(z.unknown()) }) })
    .safeParse(report.audits[rule]);
  if (!diagnostic.success) return false;
  const quantity =
    rule === "render-blocking-insight"
      ? "wastedMs"
      : rule === "bootup-time"
        ? "total"
        : "wastedBytes";
  const row = z.object({
    url: z.literal(target),
    [quantity]: z.number().positive(),
  });
  return diagnostic.data.details.items.some(
    (item) => row.safeParse(item).success,
  );
}

export function options(
  raw: unknown,
  rule: string,
  files: Source[],
  analysis: unknown,
  commit: string,
  findingId: string,
  next: boolean,
) {
  const report = z
    .object({
      commit: z.literal(commit),
      findingId: z.literal(findingId),
      rule: z.literal(rule),
      references: z.array(
        z.object({ path: z.string(), start: z.number(), end: z.number() }),
      ),
    })
    .parse(analysis);
  const context = evidence(raw, rule, files);
  const edits: Edit[] = [];
  for (const c of context.candidates) {
    if (
      !c.match ||
      !report.references.some(
        (r) => r.path === c.path && r.start === c.start && r.end === c.end,
      )
    )
      continue;
    const file = files.find((f) => f.path === c.path)!;
    const { source, path } = file;
    const before = source.split(/\r?\n/)[c.start - 1]!;
    const tag = before.trim();
    const src = tag.match(/ src="(\/[\w./-]+)"/)?.[1];
    if (
      !src ||
      src.includes("//") ||
      src.includes("..") ||
      !measured(raw, rule, src)
    )
      continue;
    const ast = parse(path, source);
    let found = false,
      head = false,
      scripts = 0;
    let imageOffset = -1;
    let shadowed = false;
    function visit(n: ts.Node) {
      if (
        ts.isIdentifier(n) &&
        n.text === "Image" &&
        !ts.isImportClause(n.parent) &&
        !ts.isJsxSelfClosingElement(n.parent)
      )
        shadowed = true;
      if (ts.isJsxElement(n) || ts.isJsxSelfClosingElement(n)) {
        const name = ts.isJsxElement(n) ? n.openingElement.tagName : n.tagName;
        if (name.getText(ast) === "script") scripts++;
        if (
          ast.getLineAndCharacterOfPosition(n.getStart(ast)).line ===
            c.start - 1 &&
          n.getText(ast) === tag
        ) {
          found = true;
          if (ts.isJsxSelfClosingElement(n)) {
            const attrs = n.attributes.properties.filter(ts.isJsxAttribute);
            const opt = attrs.find(
              (a) => a.name.getText(ast) === "unoptimized" && !a.initializer,
            );
            if (
              opt &&
              attrs
                .map((a) => a.name.getText(ast))
                .sort()
                .join(",") === "alt,height,src,unoptimized,width"
            )
              imageOffset =
                opt.getStart(ast) -
                ast.getPositionOfLineAndCharacter(c.start - 1, 0);
          }
          head =
            ts.isJsxElement(n.parent) &&
            n.parent.openingElement.tagName.getText(ast) === "head";
        }
      }
      ts.forEachChild(n, visit);
    }
    visit(ast);
    if (!found) continue;
    let recipe: Edit["recipe"], after: string;
    if (
      rule === "image-delivery-insight" &&
      next &&
      ast.statements.some(
        (n) =>
          ts.isImportDeclaration(n) &&
          n.importClause?.name?.text === "Image" &&
          !n.importClause.isTypeOnly &&
          ts.isStringLiteral(n.moduleSpecifier) &&
          n.moduleSpecifier.text === "next/image",
      ) &&
      imageOffset > 0 &&
      !shadowed &&
      /\.(?:png|jpe?g|webp)$/i.test(src) &&
      /^<Image (?:(?:src="\/[\w./-]+"|alt="[a-zA-Z -]*"|(?:width|height)=\{[1-9]\d{0,4}\}|unoptimized) ){5}\/>$/.test(
        tag,
      )
    ) {
      recipe = "image";
      after =
        before.slice(0, imageOffset) +
        before.slice(imageOffset + "unoptimized ".length);
    } else if (
      scripts === 1 &&
      ["unused-javascript", "bootup-time"].includes(rule) &&
      /^<script async src="\/[\w./-]+\.js"><\/script>$/.test(tag)
    ) {
      recipe = "priority";
      after = before.replace(" async ", ' async fetchPriority="low" ');
    } else if (
      rule === "render-blocking-insight" &&
      next &&
      head &&
      scripts === 1 &&
      path.endsWith("layout.tsx") &&
      /^<script src="\/[\w./-]+\.js"><\/script>$/.test(tag)
    ) {
      recipe = "defer";
      after = before.replace("<script ", "<script defer ");
    } else continue;
    edits.push({
      path,
      line: c.start,
      before,
      after,
      recipe,
      base: hash(source),
    });
  }
  return { observed: context.observed, edits };
}

// A sparse working tree containing only the affected regular file. Never execute source.
export function apply(
  tree: Source,
  edit: Edit,
  allowed: Edit[],
  undo = false,
): Source {
  const valid = allowed.find(
    (e) =>
      e.path === edit.path &&
      e.line === edit.line &&
      e.recipe === edit.recipe &&
      e.base === edit.base &&
      e.before === edit.before &&
      e.after === edit.after,
  );
  if (
    !valid ||
    tree.path !== edit.path ||
    edit.before === edit.after ||
    /[\r\n]/.test(edit.before + edit.after)
  )
    reject();
  parse(tree.path, tree.source);
  const parts = tree.source.split(/(\r?\n)/);
  const i = (edit.line - 1) * 2;
  if (parts[i] !== (undo ? edit.after : edit.before)) reject();
  parts[i] = undo ? edit.before : edit.after;
  const source = parts.join("");
  if (hash(undo ? source : tree.source) !== edit.base) reject();
  parse(tree.path, source);
  return { path: tree.path, source };
}
export function explain(edit: Edit) {
  return recipes[edit.recipe];
}
export function decide(raw: unknown, edits: Edit[]) {
  const result = proposal.safeParse(raw);
  if (!result.success) reject();
  const { choice, impact, explanation } = result.data;
  const edit = edits.find((_, i) => choice === "E" + i);
  if (
    !edit ||
    ![impact, explanation].every(
      (s) =>
        /^[A-Za-z][a-zA-Z ,'-]{5,249}\.?$/.test(s) &&
        !/\b(?:guaranteed|proven|will|confirmed|secrets?|tokens?|password|key)\b/i.test(
          s,
        ),
    ) ||
    !/\b(may|could|might)\b/i.test(impact)
  )
    reject();
  return { edit, impact, explanation };
}

// Local operator entry point. Keep the network-facing single-file contract unchanged.
export function planAtlasPatch(
  files: Record<string, string>,
  authorized: readonly string[],
  commit: string,
  report: unknown,
  baseline: unknown,
) {
  const rule = "render-blocking-insight";
  const { audit, analysis } = z
    .object({ audit: z.string().uuid(), analysis: z.unknown() })
    .parse(report);
  const { raw } = z
    .object({ commit: z.literal(commit), raw: z.unknown() })
    .parse(baseline);
  const path = "src/app/layout.tsx";
  const patch = atlasPatch(files, authorized);
  const source = Buffer.from(files[path]!, "base64").toString("utf8");
  // Reuse the existing pinned citation, AST and measured resource checks.
  const { edits } = options(
    raw,
    rule,
    [{ path, source }],
    analysis,
    commit,
    audit + "-" + rule,
    true,
  );
  if (edits.length !== 1 || edits[0]?.recipe !== "defer" || edits[0].line !== 7)
    reject();
  return patch;
}
