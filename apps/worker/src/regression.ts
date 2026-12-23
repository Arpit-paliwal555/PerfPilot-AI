import { mkdtemp, chmod, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { z } from "zod";
import type { RegressionCheck } from "@perfpilot/shared";
import { isolated, prepare, snapshotSchema } from "./repository";

export const pairSchema = z.strictObject({
  snapshot: snapshotSchema,
  path: z
    .string()
    .regex(
      /^(?:src\/)?(?:(?:app|pages)\/)?(?:App|layout|page|index|main|_app)\.[jt]sx?$/,
    ),
  replacement: z.string().max(360000),
});
type Pair = z.infer<typeof pairSchema>;
const command = z.object({
  log: z.object({
    exit: z.number().int().min(0).max(255).nullable(),
    stdout: z.string().max(16384),
    stderr: z.string().max(16384),
  }),
  assets: z.record(z.string(), z.string()).optional(),
});
const smoke = z.object({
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
});
export { eligible } from "@perfpilot/shared";
export async function regression(pair: Pair, authorize: () => Promise<void>) {
  const { snapshot, path, replacement } = pairSchema.parse(pair);
  if (!snapshot.files[path] || snapshot.files[path] === replacement)
    throw new Error("Invalid overlay");
  const dir = await mkdtemp(join(tmpdir(), "perfpilot-tests-"));
  const checks: RegressionCheck[] = [];
  const logs: Record<string, unknown> = {};
  try {
    const packages = await prepare(snapshot, dir);
    if (process.platform !== "win32") await chmod(dir, 0o755);
    const manifest = JSON.parse(
      Buffer.from(snapshot.files["package.json"]!, "base64").toString(),
    );
    const supported = manifest?.scripts?.test === "node --test";
    for (const variant of ["baseline", "candidate"] as const) {
      const files =
        variant === "baseline"
          ? snapshot.files
          : { ...snapshot.files, [path]: replacement };
      let assets: Record<string, string> | undefined;
      for (const check of ["project", "build", "smoke"] as const) {
        await authorize();
        const start = Date.now();
        const row: RegressionCheck = {
          variant,
          check,
          status: "failed",
          ms: 0,
          exit: null,
          detail: "Runner unavailable, timed out or returned invalid output",
        };
        const key = variant + "/" + check;
        try {
          if (check === "project" && !supported) {
            row.status = "missing";
            row.detail = "Requires a node --test script";
          } else if (check === "smoke") {
            if (!assets) {
              row.status = "blocked";
              row.detail = "Build output unavailable";
            } else {
              const raw = await isolated(
                Buffer.from(JSON.stringify(assets)),
                undefined,
                true,
              );
              const result = smoke.parse(JSON.parse(raw.toString()));
              logs[key] = result;
              row.exit = result.errors.length ? 1 : 0;
              row.status = row.exit === 0 ? "passed" : "failed";
              row.detail =
                result.errors.join(", ") ||
                "Homepage rendered without browser errors";
            }
          } else {
            const raw = await isolated(
              Buffer.from(
                JSON.stringify({
                  files,
                  packages,
                  framework: snapshot.framework,
                  check,
                }),
              ),
              dir,
            );
            const result = command.parse(JSON.parse(raw.toString()));
            logs[key] = result.log;
            row.exit = result.log.exit;
            if (check === "project") {
              const passed = Number(
                result.log.stdout.match(/^# pass (\d+)\s*$/m)?.[1] ?? 0,
              );
              const incomplete =
                /^# (?:skipped|todo|cancelled|fail) [1-9]/m.test(
                  result.log.stdout,
                );
              if (row.exit === 0 && passed > 0 && !incomplete)
                row.status = "passed";
              row.detail =
                row.exit !== 0
                  ? "Project tests failed"
                  : incomplete
                    ? "Incomplete test suite"
                    : passed
                      ? passed + " tests passed"
                      : "No passing tests discovered";
            } else {
              if (row.exit === 0 && result.assets?.["/index.html"]) {
                assets = result.assets;
                row.status = "passed";
                row.detail = "Static output produced";
              } else row.detail = "Build failed or static output missing";
            }
          }
        } catch {
          logs[key] = { failure: "runner" };
        }
        row.ms = Date.now() - start;
        checks.push(row);
      }
    }
    return { checks, logs };
  } finally {
    await rm(dir, { recursive: true, force: true, maxRetries: 3 });
  }
}
