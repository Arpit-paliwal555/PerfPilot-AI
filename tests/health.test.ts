import { test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createApp } from "../apps/api/src/app";
import { settings } from "@perfpilot/config";
import { processProbe } from "@perfpilot/shared";
import { GET } from "../apps/web/app/health/route";

test("web health", async () =>
  assert.deepEqual(await GET().json(), { service: "web", status: "ok" }));
test("ports", () => {
  assert.equal(settings({}).port, 4000);
  for (const API_PORT of ["0", "-1", "65536", "abc"])
    assert.throws(() => settings({ API_PORT }));
});
test("worker accepts only probes", () => {
  assert.deepEqual(processProbe({ name: "ping" }), { worker: "ok" });
  assert.throws(() => processProbe({ name: "audit" }));
});
for (const ready of [true, false])
  test("API readiness " + ready, async (t) => {
    const server = createApp(async () => {
      if (!ready) throw new Error("private detail");
    }).listen(0, "127.0.0.1");
    t.after(() => {
      server.close();
    });
    await once(server, "listening");
    const addr = server.address();
    assert.ok(addr && typeof addr === "object");
    const base = "http://127.0.0.1:" + addr.port;
    assert.deepEqual(await (await fetch(base + "/health")).json(), {
      service: "api",
      status: "ok",
    });
    const res = await fetch(base + "/ready");
    assert.equal(res.status, ready ? 200 : 503);
    assert.deepEqual(await res.json(), {
      service: "api",
      status: ready ? "ok" : "unavailable",
    });
    assert.equal((await fetch(base + "/audit")).status, 404);
  });
