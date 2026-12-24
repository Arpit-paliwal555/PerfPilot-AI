import { atlasPatch } from "@perfpilot/config/dist/atlas";
import { mkdtemp, chmod, rm } from "node:fs/promises";
import { createHash } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { z } from "zod";
import { requiredChecks, type RegressionCheck } from "@perfpilot/shared";
import {
  isolated,
  prepare,
  snapshotSchema,
  dependencies,
  SandboxTimeout,
} from "./repository";
export { eligible } from "@perfpilot/shared";
const sha = z.string().regex(/^[a-f0-9]{64}$/);
export const pairSchema = z.strictObject({
  snapshot: snapshotSchema,
  path: z
    .string()
    .regex(
      /^(?:src\/)?(?:(?:app|pages)\/)?(?:App|layout|page|index|main|_app)\.[jt]sx?$/,
    ),
  replacement: z.string().min(1).max(360000),
  base: sha,
  digest: sha,
  line: z.number().int().positive(),
});
type Pair = z.infer<typeof pairSchema>;
type Check = RegressionCheck["check"];
type State = RegressionCheck["status"];
const command = z.object({
  log: z.object({
    exit: z.number().int().min(0).max(255).nullable(),
    stdout: z.string().max(16384),
    stderr: z.string().max(16384),
    timeout: z.boolean(),
    overflow: z.boolean(),
    included: z.boolean(),
  }),
  assets: z.record(z.string(), z.string()).optional(),
});
const browser = z.object({
  errors: z
    .array(
      z.enum([
        "console",
        "exception",
        "request",
        "http",
        "navigation",
        "empty",
      ]),
    )
    .max(6),
  stage: z
    .enum([
      "initial",
      "germany",
      "cache",
      "malformed",
      "offline",
      "cancel",
      "invalid",
    ])
    .optional(),
  lookupMs: z.number().optional(),
  interaction: z.enum(["passed", "failed", "unsupported", "timed out"]),
});
const commands: Record<Check, string> = {
  integrity: "SHA-256 + single-line comparison",
  typecheck: "tsc --noEmit --noCheck false --listFiles -p tsconfig.json",
  lint: "eslint --max-warnings=0 --format json . <target>",
  project: "node --test --test-reporter=tap",
  build: "Static production build",
  functional: "Playwright Chromium / Enter and Space",
};
export function intact(pair: Pair) {
  const original = pair.snapshot.files[pair.path];
  if (!original) return false;
  const a = Buffer.from(original, "base64"),
    b = Buffer.from(pair.replacement, "base64");
  const hash = (x: Buffer) => createHash("sha256").update(x).digest("hex");
  if (hash(a) !== pair.base || hash(b) !== pair.digest || a.equals(b))
    return false;
  const left = a.toString().split("\n"),
    right = b.toString().split("\n");
  return (
    left.length === right.length &&
    left.every((s, i) => i + 1 === pair.line || s === right[i])
  );
}
export function testVerdict(stdout: string) {
  const count = (key: string) => {
    const lines = [
      ...stdout.matchAll(new RegExp("^# " + key + " (\\d+)$", "gm")),
    ];
    return lines.length === 1 ? Number(lines[0]?.[1]) : NaN;
  };
  const passed = count("pass");
  return passed > 0 &&
    passed === count("tests") &&
    ["skipped", "todo", "cancelled", "fail"].every((k) => count(k) === 0)
    ? passed
    : 0;
}
export function safeLog(check: Check, out: string, err: string) {
  const lines = (s: string) => s.split("\n").filter(Boolean).length;
  const fallback =
    lines(out) + " stdout lines, " + lines(err) + " stderr lines";
  if (check === "project")
    return (
      out
        .split("\n")
        .filter((l) =>
          /^# (tests|pass|fail|skipped|todo|cancelled) \d{1,8}$/.test(l),
        )
        .slice(-6)
        .join(" / ") || fallback
    );
  if (check === "lint") {
    try {
      const files = z
        .array(
          z.object({
            errorCount: z.number().int().nonnegative(),
            warningCount: z.number().int().nonnegative(),
          }),
        )
        .parse(JSON.parse(out));
      return (
        "Files " +
        files.length +
        " / Errors " +
        files.reduce((n, f) => n + f.errorCount, 0) +
        " / Warnings " +
        files.reduce((n, f) => n + f.warningCount, 0)
      );
    } catch {
      return fallback;
    }
  }
  if (check === "build") {
    const text = out + "\n" + err;
    const categories = [
      /could not resolve|module not found/i.test(text)
        ? "Module resolution failed"
        : "",
      /transform failed/i.test(text) ? "Transform failed" : "",
      /syntaxerror/i.test(text) ? "Syntax error" : "",
      /build failed/i.test(text) ? "Build failed" : "",
    ].filter(Boolean);
    return categories.join(" / ") || fallback;
  }
  return fallback;
}
function record(
  variant: RegressionCheck["variant"],
  check: Check,
): RegressionCheck {
  return {
    variant,
    check,
    status: "infrastructure error",
    command: commands[check],
    detail: "Sandbox or tool output unavailable",
    exit: null,
    ms: 0,
    log: "No process result",
  };
}
function finish(
  row: RegressionCheck,
  status: State,
  detail: string,
  log: string,
) {
  row.status = status;
  row.detail = detail;
  row.log = log;
}
function blocked(status: State, reason: string, elapsed: number) {
  return (["baseline", "candidate"] as const).flatMap((variant) =>
    requiredChecks.map((check) => {
      const row = record(variant, check);
      finish(
        row,
        check === "integrity" ? status : "unsupported",
        check === "integrity" ? reason : "Prerequisite unavailable",
        "Execution stopped before project commands",
      );
      if (check === "integrity") row.ms = elapsed;
      return row;
    }),
  );
}
export async function regression(
  pair: Pair,
  authorize: () => Promise<void>,
  capture?: (variant: RegressionCheck["variant"], assets: Buffer) => void,
) {
  const start = Date.now();
  const { snapshot, path, replacement } = pairSchema.parse(pair);

  const logs: Record<string, unknown> = {};
  if (!intact(pair))
    return {
      checks: blocked(
        "failed",
        "Patch digest or line conflict",
        Date.now() - start,
      ),
      logs,
    };
  return runChecks(
    snapshot,
    path,
    { ...snapshot.files, [path]: replacement },
    start,
    authorize,
    capture,
    false,
  );
}
type Capture = (variant: RegressionCheck["variant"], assets: Buffer) => void;
export async function atlasRegression(
  files: Record<string, string>,
  authorized: readonly string[],
  authorize: () => Promise<void>,
  capture: Capture,
) {
  const start = Date.now();
  const patch = atlasPatch(files, authorized);
  return runChecks(
    { framework: "Next.js", files: patch.rollback() },
    "src/app/page.tsx",
    patch.files,
    start,
    authorize,
    capture,
    true,
  );
}
async function runChecks(
  snapshot: Pair["snapshot"],
  path: string,
  candidate: Record<string, string>,
  start: number,
  authorize: () => Promise<void>,
  capture: Capture | undefined,
  atlas: boolean,
) {
  const checks: RegressionCheck[] = [];
  const logs: Record<string, unknown> = {};
  const integrityMs = Date.now() - start;
  let supported = false;
  try {
    dependencies(snapshot);
    const manifest = JSON.parse(
      Buffer.from(snapshot.files["package.json"]!, "base64").toString(),
    );
    supported = manifest?.scripts?.test === "node --test";
  } catch {
    return {
      checks: blocked(
        "unsupported",
        "Unsupported manifest or dependency lock",
        Date.now() - start,
      ),
      logs,
    };
  }
  await authorize();
  const dir = await mkdtemp(join(tmpdir(), "perfpilot-tests-"));
  try {
    let packages: string[];
    try {
      packages = await prepare(snapshot, dir);
      if (process.platform !== "win32") await chmod(dir, 0o755);
    } catch (e) {
      return {
        checks: blocked(
          e instanceof SandboxTimeout ? "timed out" : "infrastructure error",
          "Dependency staging failed",
          Date.now() - start,
        ),
        logs,
      };
    }
    for (const variant of ["baseline", "candidate"] as const) {
      const files = variant === "baseline" ? snapshot.files : candidate;
      let assets: Record<string, string> | undefined;
      for (const check of requiredChecks) {
        const row = record(variant, check);
        checks.push(row);
        if (check === "integrity") {
          if (atlas)
            row.command = "Atlas fixed manifest and SHA-256 verification";
          row.ms = integrityMs;
          row.exit = 0;
          finish(
            row,
            "passed",
            "Pinned source and patch match",
            atlas
              ? "Verified eight originals and four authorized outputs"
              : "Verified both file digests and exactly one changed line",
          );
          continue;
        }
        if (
          (check === "typecheck" &&
            (!files["tsconfig.json"] ||
              !packages.includes("node_modules/typescript"))) ||
          (check === "lint" &&
            (!packages.includes("node_modules/eslint") ||
              !Object.keys(files).some((k) =>
                /^eslint\.config\.[cm]?js$/.test(k),
              ))) ||
          (check === "project" && !supported) ||
          (check === "functional" && !assets)
        ) {
          finish(
            row,
            "unsupported",
            check === "typecheck"
              ? "Requires TypeScript and tsconfig.json"
              : check === "lint"
                ? "Requires ESLint and a flat JS configuration"
                : check === "project"
                  ? "Requires a node --test script"
                  : "Build produced no usable page",
            "Skipped because a prerequisite was missing",
          );
          continue;
        }
        await authorize();
        const begin = Date.now();
        const key = variant + "/" + check;
        try {
          if (check === "functional") {
            const result = browser.parse(
              JSON.parse(
                (
                  await isolated(
                    Buffer.from(JSON.stringify(assets)),
                    undefined,
                    atlas && variant === "candidate" ? "atlas" : true,
                  )
                ).toString(),
              ),
            );
            if (
              atlas &&
              variant === "candidate" &&
              result.lookupMs === undefined &&
              result.interaction === "passed"
            )
              throw Error();
            logs[key] = result;
            const status =
              result.interaction === "timed out"
                ? "timed out"
                : result.errors.length
                  ? "failed"
                  : result.interaction;
            row.exit = status === "passed" ? 0 : status === "failed" ? 1 : null;
            finish(
              row,
              status,
              status === "passed"
                ? "Disclosure opened and closed"
                : status === "unsupported"
                  ? "No supported disclosure on the homepage"
                  : status === "timed out"
                    ? "Navigation or interaction exceeded its deadline"
                    : "Page or interaction failed",
              result.errors.join(", ") ||
                "Keyboard toggle / " + result.interaction,
            );
          } else {
            if (check === "typecheck" && /\.jsx?$/.test(path))
              row.command += " --allowJs --checkJs";
            if (check === "build")
              row.command =
                snapshot.framework === "React" ? "vite build" : "next build";
            const raw = await isolated(
              Buffer.from(
                JSON.stringify({
                  files,
                  packages,
                  framework: snapshot.framework,
                  check,
                  target: path,
                  atlas,
                }),
              ),
              dir,
            );
            const result = command.parse(JSON.parse(raw.toString()));
            const log = result.log;
            logs[key] = log;
            row.exit = log.exit;
            const summary = safeLog(check, log.stdout, log.stderr);
            if (log.timeout)
              finish(row, "timed out", "Command exceeded 90 seconds", summary);
            else if (log.exit === null || log.overflow)
              finish(
                row,
                "infrastructure error",
                "Process interrupted or output limit exceeded",
                summary,
              );
            else if (log.exit !== 0) {
              const codes =
                check === "typecheck"
                  ? [...new Set(log.stdout.match(/\bTS\d{3,6}\b/g))]
                      .slice(0, 8)
                      .join(", ")
                  : "";
              finish(
                row,
                "failed",
                check === "typecheck"
                  ? "TypeScript reported errors"
                  : check === "lint"
                    ? "Lint violations or configuration errors"
                    : check === "project"
                      ? "Project tests failed"
                      : "Production build failed",
                codes || "Nonzero exit / " + summary,
              );
            } else if (check === "project") {
              const passed = testVerdict(log.stdout);
              finish(
                row,
                passed ? "passed" : "failed",
                passed
                  ? "Project tests complete"
                  : "Empty, incomplete or skipped test suite",
                passed
                  ? passed + " passing tests"
                  : "TAP summary did not confirm all tests passed",
              );
            } else if (check === "build") {
              if (result.assets?.["/index.html"]) {
                assets = result.assets;
                capture?.(variant, Buffer.from(JSON.stringify(assets)));
                finish(
                  row,
                  "passed",
                  "Production build complete",
                  Object.keys(assets).length + " static files",
                );
              } else
                finish(
                  row,
                  "failed",
                  "Static entry point missing",
                  "No index.html",
                );
            } else
              finish(
                row,
                log.included ? "passed" : "unsupported",
                log.included
                  ? "Target checked"
                  : "Tool excluded the target file",
                summary,
              );
          }
        } catch (error) {
          if (error instanceof SandboxTimeout)
            finish(
              row,
              "timed out",
              "Container exceeded its deadline",
              "Worker stopped execution",
            );
          logs[key] = { failure: row.status };
        } finally {
          row.ms = Date.now() - begin;
        }
      }
    }
    return { checks, logs };
  } finally {
    await rm(dir, { recursive: true, force: true, maxRetries: 3 });
  }
}
