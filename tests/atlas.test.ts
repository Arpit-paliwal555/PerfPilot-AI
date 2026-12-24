import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { atlasPatch, atlasPaths } from "@perfpilot/config/dist/atlas";
const snapshot = Object.fromEntries(
  [
    ...atlasPaths,
    "package.json",
    "package-lock.json",
    "tsconfig.json",
    "eslint.config.mjs",
  ].map((path) => [
    path,
    Buffer.from(
      readFileSync("tests/fixtures/atlas/" + path, "utf8").replaceAll(
        "\r\n",
        "\n",
      ),
    ).toString("base64"),
  ]),
);
test("Atlas commits exactly the four fixed changes as one immutable overlay", () => {
  const original = { ...snapshot };
  const patch = atlasPatch(snapshot, atlasPaths);
  assert.deepEqual(
    patch.log.map((x) => x.path),
    atlasPaths,
  );
  assert.equal(Object.isFrozen(patch.files), true);
  for (const path of Object.keys(snapshot))
    assert.equal(
      patch.files[path] !== snapshot[path],
      atlasPaths.includes(path),
    );
  assert.deepEqual(patch.rollback(), original);
  assert.deepEqual(snapshot, original);
});
test("Atlas fails closed on partial consent, duplicates, traversal or changed inputs", () => {
  for (const auth of [
    atlasPaths.slice(1),
    [...atlasPaths, atlasPaths[0]!],
    [...atlasPaths, "../package.json"],
  ])
    assert.throws(() => atlasPatch(snapshot, auth));
  for (const path of Object.keys(snapshot)) {
    const conflict = { ...snapshot, [path]: "YQ==" };
    const prior = { ...conflict };
    assert.throws(() => atlasPatch(conflict, atlasPaths));
    assert.deepEqual(conflict, prior);
  }
  assert.throws(() =>
    atlasPatch({ ...snapshot, "../secret": "YQ==" }, atlasPaths),
  );
});

import { planAtlasPatch } from "../apps/api/src/ai/patch";
test("Atlas planning binds the measured script, cited line and snapshot revision", () => {
  const audit = "170822b5-3143-450b-83e0-80e050fbf9fe",
    commit = "a".repeat(40),
    rule = "render-blocking-insight";
  const analysis = {
    commit,
    rule,
    findingId: audit + "-" + rule,
    references: [{ path: "src/app/layout.tsx", start: 7, end: 7 }],
  };
  const row = { url: "https://fixture.test/regions.js", wastedMs: 50 };
  const raw = {
    finalUrl: "https://fixture.test/",
    audits: {
      [rule]: { id: rule, score: 0, details: { items: [row] } },
      "first-contentful-paint": {
        id: "first-contentful-paint",
        numericValue: 1000,
      },
    },
  };
  const run = () =>
    planAtlasPatch(
      snapshot,
      atlasPaths,
      commit,
      { audit, analysis },
      { commit, raw },
    );
  assert.equal(run().log.length, 4);
  analysis.commit = "b".repeat(40);
  assert.throws(run);
  analysis.commit = commit;
  analysis.references[0]!.start = 6;
  assert.throws(run);
  analysis.references[0]!.start = 7;
  row.wastedMs = 0;
  assert.throws(run);
  row.wastedMs = 50;
  row.url = "https://elsewhere.test/regions.js";
  assert.throws(run);
});
