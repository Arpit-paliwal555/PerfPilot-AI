import { execFileSync } from "node:child_process";
import { randomUUID, createHash } from "node:crypto";
import { mkdtemp, rm, writeFile, readFile, chmod } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import assert from "node:assert/strict";
import { isolatedPage } from "@perfpilot/config/dist/audit";
import { prepare, isolated } from "../src/repository";
import { parseReport, sealReport } from "../src/report";
import { observe } from "../src/experiment";
import { openReport } from "../../api/src/ai/evidence";

const root = ".audit-evidence/";
const git = (...args: string[]) =>
  execFileSync("git", ["-C", root + "atlas", ...args], { timeout: 10000 });
export const head = () => git("rev-parse", "HEAD").toString().trim();
export const commit = head();
export const path = "src/app/layout.tsx";
export const files: Record<string, string> = {};
for (const name of [
  "package.json",
  "package-lock.json",
  "tsconfig.json",
  "next.config.mjs",
  "eslint.config.mjs",
  path,
  "src/app/page.tsx",
  "tests/atlas.test.mjs",
]) {
  files[name] = git("show", commit + ":" + name).toString("base64");
}
export const snapshot = { framework: "Next.js" as const, files };
export async function save(id: string, data: unknown) {
  await writeFile(root + id + ".bin", sealReport(id, data), { flag: "wx" });
}
export async function load(id: string, suffix: "" | "-passed" = "") {
  assert.match(id, /^[a-f0-9-]{36}$/);
  return openReport(id + suffix, await readFile(root + id + suffix + ".bin"));
}
async function baseline() {
  const id = randomUUID();
  console.log({ commit, id });
  const dir = await mkdtemp(join(tmpdir(), "atlas-"));
  try {
    const packages = await prepare(snapshot, dir);
    if (process.platform !== "win32") await chmod(dir, 0o755);
    let assets: Buffer | undefined;
    for (const check of ["build", "typecheck", "lint", "project"]) {
      const result = JSON.parse(
        (
          await isolated(
            Buffer.from(
              JSON.stringify({ ...snapshot, packages, check, target: path }),
            ),
            dir,
          )
        ).toString(),
      );
      await save(id + "-" + check, result.log);
      console.log(check, result.log.exit, result.log.included);
      assert.equal(result.log.exit, 0);
      assert.ok(
        result.log.included && !result.log.timeout && !result.log.overflow,
      );
      if (check === "project") assert.match(result.log.stdout, /# pass [1-9]/);
      if (check === "build") {
        assert.ok(result.assets["/index.html"] && result.assets["/regions.js"]);
        assets = Buffer.from(JSON.stringify(result.assets));
        const raw = JSON.parse((await isolated(assets)).toString());
        await save(id, { commit, raw });
        console.log(
          JSON.stringify({
            sha256: createHash("sha256")
              .update(JSON.stringify(raw))
              .digest("hex"),
            ...parseReport(raw, isolatedPage),
            ...observe(raw, 1),
            blocking: raw.audits["render-blocking-insight"]?.details?.items,
          }),
        );
      }
    }
    assert.ok(assets);
    const browser = JSON.parse(
      (await isolated(assets, undefined, true)).toString(),
    );
    console.log(browser);
    assert.deepEqual(browser.errors, []);
    assert.equal(browser.interaction, "passed");
    await save(id + "-passed", { commit, browser });
  } finally {
    await rm(dir, { recursive: true, force: true, maxRetries: 3 });
  }
}
if (process.argv.includes("--baseline"))
  baseline().catch((e) => {
    console.error(e.name, "Baseline stopped");
    process.exitCode = 1;
  });
