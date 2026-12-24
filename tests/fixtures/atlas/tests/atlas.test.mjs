import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import "../next.config.mjs";
test("region dictionary supports lookup across languages", () => {
  const script = readFileSync("public/regions.js", "utf8");
  const data = JSON.parse(script.slice("window.regions=".length, -1));
  assert.equal(data.IN.en, "India");
  assert.equal(data.DE.de, "Deutschland");
  assert.ok(Object.keys(data.IN).length > 50);
});
