import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { planAtlasPatch } from "../../api/src/ai/patch";
import { eligible, type Variant } from "@perfpilot/shared";
import { z } from "zod";
import { atlasRegression } from "../src/regression";
import { benchmark } from "../src/experiment";
import { head, commit, files, save, load } from "./atlas";
const id = randomUUID();
const investigation = "5a7da2bc-a635-492f-b381-9c770599b0a7";
// Operator scope for this local sample only. Recipe expansion requires separate consent.
const authorized = [
  "next.config.mjs",
  "src/app/layout.tsx",
  "src/app/page.tsx",
  "tests/atlas.test.mjs",
] as const;
const events: unknown[] = [];
function record(event: string, details?: unknown) {
  const entry = { event, time: new Date().toISOString(), details };
  events.push(entry);
  console.log(entry);
}
async function run() {
  const authorize = async () => {
    assert.equal(head(), commit);
  };
  record("start", { id, commit, investigation });
  const report = await load(investigation);
  const { audit } = z.object({ audit: z.string().uuid() }).parse(report);
  await authorize();
  const patch = planAtlasPatch(
    files,
    authorized,
    commit,
    report,
    await load(audit),
  );
  record("staged", patch.log);
  try {
    const builds: Partial<Record<Variant, Buffer>> = {};
    const result = await atlasRegression(
      files,
      authorized,
      authorize,
      (variant, assets) => {
        builds[variant] = assets;
        record("built", variant);
      },
    );
    await save(id + "-checks", result);
    record(
      "checks",
      result.checks.map((c) => [c.variant, c.check, c.status, c.detail]),
    );
    assert.ok(eligible(result.checks));
    const a = JSON.parse(builds.baseline!.toString()),
      b = JSON.parse(builds.candidate!.toString());
    const original = Buffer.from(a["/regions.js"], "base64").toString();
    assert.ok(original.startsWith("window.regions=") && original.endsWith(";"));
    const dictionary = JSON.parse(original.slice("window.regions=".length, -1));
    assert.equal(Object.keys(dictionary).length, 280);
    assert.ok(!b["/regions.js"]);
    const paths = Object.keys(b).filter((k) => k.startsWith("/regions/"));
    assert.equal(paths.length, 280);
    const seen = new Set<string>();
    for (const key of paths) {
      const code = key.match(
        /^\/regions\/[a-f0-9]{16}\/([A-Z]{2})\.json$/,
      )?.[1];
      assert.ok(code && !seen.has(code));
      seen.add(code);
      assert.deepEqual(
        JSON.parse(Buffer.from(b[key], "base64").toString()),
        dictionary[code],
      );
    }
    record("dictionary parity", seen.size);
    const summary = await benchmark(
      result.checks,
      builds,
      authorize,
      async (n, v, raw) => {
        await save(id + "-" + n + "-" + v, raw);
        record("measurement", { n, v });
      },
    );
    await authorize();
    await save(id, {
      summary,
      commit,
      investigation,
      origin: "deterministic-atlas-v1",
      manifest: patch.log,
    });
    record("decision", {
      conclusion: summary.conclusion,
      reason: summary.reason,
    });
    assert.equal(summary.samples.length, 6);
  } finally {
    assert.deepEqual(patch.rollback(), files);
    record("overlay discarded");
  }
}
run()
  .catch((e) => {
    record("stopped", e.name);
    process.exitCode = 1;
  })
  .finally(() => save(id + "-events", events));
