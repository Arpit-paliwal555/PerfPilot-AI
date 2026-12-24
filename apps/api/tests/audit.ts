import { randomBytes, createDecipheriv } from "node:crypto";
import { gunzipSync } from "node:zlib";
import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdir, writeFile } from "node:fs/promises";
import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import { Queue, Worker } from "bullmq";
import { PrismaClient } from "@prisma/client";
import { settings } from "@perfpilot/config";
import { auditKey, sampleUrl, proof } from "@perfpilot/config/dist/audit";
import { chromium } from "@playwright/test";
import { createApp } from "../src/app";
import { githubRouter } from "../src/github/router";
import { githubStore } from "../src/github/store";
import { sessionDigest } from "../src/github/credentials";
import { processAudit } from "../../worker/src/audit";
import { parseReport } from "../../worker/src/report";

async function test() {
  const db = new PrismaClient();
  const store = githubStore(db);
  const id =
    "9" +
    BigInt("0x" + randomBytes(6).toString("hex"))
      .toString()
      .padStart(15, "0");
  const user = { id, login: "fixture" };
  const cookie = randomBytes(32).toString("base64url");
  const sid = sessionDigest(cookie);
  const tokenKey = randomBytes(32);
  const session = { user, token: "fixture", expires: Date.now() + 600000 };
  const repo = {
    id,
    ownerId: id,
    installationId: id,
    name: "fixture/timer",
    commit: "a".repeat(40),
    framework: "React" as const,
  };
  const web = "http://127.0.0.1:3210";
  process.env.WEB_ORIGIN = web;
  process.env.API_PORT = "4210";
  process.env.AUDIT_TARGETS = id + "=" + sampleUrl;
  process.env.AUDIT_KEY = randomBytes(32).toString("hex");
  const { connection } = settings();
  const queue = new Queue("sample-" + id, { connection });
  let authorized = true;
  let logoutDuringDiscovery = false;
  const router = githubRouter(
    store,
    {
      tokenKey,
      appId: 1,
      slug: "fixture",
      web,
      privateKey: "fixture",
      clientId: "fixture",
      clientSecret: "fixture",
      callback: "",
      webhookSecret: "fixture",
    },
    {
      async login() {
        return session;
      },
      async discover() {
        if (logoutDuringDiscovery) await store.logout(sid);
        return authorized ? [repo] : [];
      },
      async inspect() {
        return repo;
      },
    },
    { queue, db },
  );
  const server = createApp(async () => {}, router).listen(4210, "127.0.0.1");
  await once(server, "listening");
  const worker = new Worker(queue.name, (job) => processAudit(db, job), {
    connection,
  });
  worker.on("failed", () => console.error("Sample job failed"));
  const browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL,
  });
  const next = spawn(
    process.execPath,
    [
      require.resolve("next/dist/bin/next"),
      "start",
      "apps/web",
      "-H",
      "127.0.0.1",
      "-p",
      "3210",
    ],
    {
      env: { ...process.env, API_URL: "http://127.0.0.1:4210" },
      stdio: "ignore",
    },
  );
  try {
    for (let n = 0; n < 60; n++) {
      if (next.exitCode !== null) throw new Error("Next startup failed");
      if (
        await fetch(web + "/health", { signal: AbortSignal.timeout(1000) })
          .then((r) => r.ok)
          .catch(() => false)
      )
        break;
      await delay(500);
    }
    await store.login(user, session, sid, tokenKey, "none");
    await store.save(id, repo, sid);
    const pending = await db.audit.create({
      data: {
        userId: id,
        repositoryId: id,
        commit: repo.commit,
        target: sampleUrl,
        status: "RUNNING",
        sessionHash: sid,
      },
    });
    const check = () =>
      fetch("http://127.0.0.1:4210/api/github/audit-check", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: web,
          "x-audit-proof": proof(pending.id),
        },
        body: JSON.stringify({ id: pending.id }),
        signal: AbortSignal.timeout(10000),
      });
    assert.equal((await check()).status, 204);
    process.env.AUDIT_TARGETS = "";
    assert.equal((await check()).status, 403);
    process.env.AUDIT_TARGETS = id + "=" + sampleUrl;
    logoutDuringDiscovery = true;
    assert.equal((await check()).status, 403);
    logoutDuringDiscovery = false;
    await db.audit.delete({ where: { id: pending.id } });
    await store.login(user, session, sid, tokenKey, "none");
    await worker.waitUntilReady();
    const context = await browser.newContext();
    await context.addCookies([
      {
        name: "pp_session",
        value: cookie,
        url: web + "/api/github/session",
        httpOnly: true,
      },
    ]);
    const page = await context.newPage();
    const endpoint = web + "/api/github/audits";
    const start = (target: string) =>
      context.request.post(endpoint, {
        headers: { origin: web },
        data: { repositoryId: id, target },
      });
    assert.equal((await start("http://127.0.0.1/")).status(), 403);
    authorized = false;
    assert.equal((await start(sampleUrl)).status(), 403);
    authorized = true;
    await page.goto(web + "/dashboard/repositories");
    await page.getByRole("link", { name: "Audit performance" }).click();
    await page.getByRole("radio", { name: /Deployed website/ }).check();
    await page.getByLabel(/Approved application URL/).fill(sampleUrl);
    const response = page.waitForResponse(
      (r) => r.url() === endpoint && r.request().method() === "POST",
    );
    await page.getByRole("button", { name: "Start audit" }).click();
    const accepted = await response;
    assert.equal(accepted.status(), 202);
    const { id: runId } = await db.audit.findFirstOrThrow({
      where: { userId: id, repositoryId: id },
      select: { id: true },
    });
    assert.equal((await start(sampleUrl)).status(), 429);
    await page
      .getByText(
        /Audit complete|Lighthouse could not|authorization failed|storage failed/i,
      )
      .first()
      .waitFor({ timeout: 150000 });
    const row = await db.audit.findUniqueOrThrow({
      where: { id: runId },
      include: { findings: true },
    });
    assert.equal(row.status, "SUCCEEDED", row.failure ?? "Missing result");
    assert.ok(row.sealedReport);
    const bytes = Buffer.from(row.sealedReport);
    const decipher = createDecipheriv(
      "aes-256-gcm",
      auditKey(),
      bytes.subarray(0, 12),
    );
    decipher.setAAD(Buffer.from(runId));
    decipher.setAuthTag(bytes.subarray(12, 28));
    const report = JSON.parse(
      gunzipSync(
        Buffer.concat([decipher.update(bytes.subarray(28)), decipher.final()]),
      ).toString(),
    );
    const parsed = parseReport(report, sampleUrl);
    assert.equal(report.requestedUrl, sampleUrl);
    await mkdir(".audit-evidence", { recursive: true, mode: 0o700 });
    await writeFile(
      ".audit-evidence/" + runId + ".json",
      JSON.stringify(report),
      { flag: "wx", mode: 0o600 },
    );
    // PostgreSQL JSON numbers can round-trip one floating point step apart.
    const stored = row.metrics as Record<string, number>;
    assert.deepEqual(
      Object.keys(stored).sort(),
      Object.keys(parsed.metrics).sort(),
    );
    for (const [name, value] of Object.entries(parsed.metrics)) {
      const actual = stored[name];
      assert.ok(
        typeof actual === "number" && Math.abs(actual - value) < 1e-9,
        name,
      );
    }
    assert.equal(row.score, parsed.score);
    assert.equal(row.findings.length, parsed.findings.length);
    const summary = page
      .locator("section")
      .filter({ has: page.getByLabel("Successful audit") })
      .last();
    await summary.getByText("Total Blocking Time", { exact: true }).waitFor();
    assert.equal(
      await summary
        .getByText("Total Blocking Time", { exact: true })
        .locator("../strong")
        .textContent(),
      Math.round(parsed.metrics.tbtMs) + " ms",
    );
    const read = () => context.request.get(endpoint + "?repositoryId=" + id);
    const body = await (await read()).json();
    await page.getByText(/Detailed report/).waitFor();
    await page.reload();
    await page.getByRole("radio", { name: /Deployed website/ }).check();
    await page.getByText(/Detailed report/).waitFor();
    assert.equal(body[0].score, row.score);
    assert.ok(
      !("sealedReport" in body[0]) &&
        !("sessionHash" in body[0]) &&
        !("target" in body[0]),
    );
    await page.goto(web + "/dashboard");
    await page
      .getByRole("region", { name: "Recent workflows" })
      .getByRole("link", { name: /Open audit|Audit evidence/ })
      .first()
      .click();
    assert.equal(new URL(page.url()).searchParams.get("auditId"), runId);
    await page.getByText(/Detailed report/).waitFor();
    authorized = false;
    assert.deepEqual(
      (await (await context.request.get(web + "/api/github/workflows")).json())
        .items,
      [],
    );
    assert.equal((await read()).status(), 403);
    assert.equal(
      (
        await context.request.get(web + "/api/github/report?id=" + runId)
      ).status(),
      403,
    );
    console.log(
      JSON.stringify({
        lighthouse: report.lighthouseVersion,
        score: row.score,
        metrics: row.metrics,
        findings: row.findings.length,
        encryptedBytes: bytes.length,
      }),
    );
  } finally {
    next.kill();
    await browser.close();
    await worker.close();
    server.close();
    await queue.obliterate({ force: false });
    await queue.close();
    await db.audit.deleteMany({ where: { userId: id } });
    await db.gitHubInstallation.deleteMany({ where: { id } });
    await db.user.deleteMany({ where: { id } });
    await db.integrationEvent.deleteMany({ where: { actorId: id } });
    await db.$disconnect();
  }
}
test().catch((e) => {
  console.error(e instanceof Error ? e.message.slice(0, 300) : "Sample failed");
  process.exit(1);
});
