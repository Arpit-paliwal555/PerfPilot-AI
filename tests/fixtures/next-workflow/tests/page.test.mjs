import process from "node:process";
import { networkInterfaces } from "node:os";
import { existsSync } from "node:fs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
test("retains the heading and async widget", () => {
  const source = readFileSync("src/pages/index.jsx", "utf8");
  assert.match(source, /<h1>Reading list<\/h1>/);
  assert.match(source, /<script async [^>]*src="\/widget.js"/);
});

test("isolated non-root test process", () => {
  assert.notEqual(process.getuid(), 0);
  assert.ok(
    Object.values(networkInterfaces())
      .flat()
      .every((i) => i.internal),
  );
  const status = readFileSync("/proc/self/status", "utf8");
  assert.match(status, /NoNewPrivs:\s+1/);
  assert.match(status, /CapEff:\s+0+\n/);
  assert.match(status, /Seccomp:\s+2/);
  assert.match(readFileSync("/proc/self/mounts", "utf8"), /\s\/\s\S+\sro,/);
  assert.equal(existsSync("/var/run/docker.sock"), false);
  for (const key of [
    "GITHUB_TOKEN",
    "OPENAI_API_KEY",
    "DATABASE_URL",
    "AUDIT_KEY",
  ])
    assert.equal(process.env[key], undefined);
});
