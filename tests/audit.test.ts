import { test } from "node:test";
import assert from "node:assert/strict";
import {
  approved,
  publicAddress,
  sampleUrl,
} from "@perfpilot/config/dist/audit";
import { processAudit } from "../apps/worker/src/audit";
import { parseReport } from "../apps/worker/src/report";
import type { PrismaClient } from "@prisma/client";
const target = "https://app.example.com/";
test("audit URLs require an exact deployment approval and public HTTPS", () => {
  assert.ok(approved("5", target, "5=" + target));
  assert.ok(!approved("6", target, "5=" + target));
  for (const raw of [
    "http://app.example.com/",
    "https://localhost/",
    "https://metadata.google.internal/",
    "https://127.1/",
    "https://[::1]/",
    "https://app.example.com:8443/",
    "https://a:b@app.example.com/",
    "https://app.example.com/?secret",
    "https://app.example.com/#fragment",
    "file:///etc/hosts",
    "https://2130706433/",
    "https://app.example.com/../",
  ]) {
    assert.equal(approved("5", raw, "5=" + raw), false);
  }
  assert.equal(approved("5", sampleUrl, ""), false);
});
test("pinning rejects private, reserved, local, metadata and IPv6 destinations", () => {
  for (const ip of [
    "10.0.0.1",
    "127.0.0.2",
    "172.31.0.1",
    "192.168.0.1",
    "169.254.169.254",
    "168.63.129.16",
    "100.100.100.200",
    "198.18.1.1",
    "0.0.0.0",
    "224.0.0.1",
    "::ffff:127.0.0.1",
    "::1",
    "example.com",
    "192.0.2.1",
  ])
    assert.equal(publicAddress(ip), false);
  assert.ok(publicAddress("93.184.216.34"));
});
const fixture = {
  requestedUrl: target,
  finalDisplayedUrl: target,
  lighthouseVersion: "fixture",
  categories: { performance: { score: 0 } },
  audits: {
    "network-requests": {
      details: {
        items: [{ resourceType: "Document", url: target, statusCode: 200 }],
      },
    },
    ...Object.fromEntries(
      [
        "first-contentful-paint",
        "largest-contentful-paint",
        "speed-index",
        "total-blocking-time",
        "cumulative-layout-shift",
      ].map((id, i) => [
        id,
        { id, numericValue: i, scoreDisplayMode: "numeric" },
      ]),
    ),
    "unused-javascript": {
      id: "unused-javascript",
      score: 0.2,
      scoreDisplayMode: "metricSavings",
      details: { overallSavingsBytes: 5000 },
    },
    "bootup-time": { id: "bootup-time", score: 1, scoreDisplayMode: "numeric" },
    "image-delivery-insight": {
      id: "image-delivery-insight",
      score: null,
      scoreDisplayMode: "notApplicable",
    },
  },
};
test("Lighthouse fixture preserves zero, distinguishes lab metrics and extracts failing rules only", () => {
  const parsed = parseReport(fixture, target);
  assert.equal(parsed.score, 0);
  assert.deepEqual(parsed.metrics, {
    fcpMs: 0,
    lcpMs: 1,
    speedIndexMs: 2,
    tbtMs: 3,
    cls: 4,
  });
  assert.equal(parsed.findings.length, 1);
  assert.equal(parsed.findings[0]?.rule, "unused-javascript");
  assert.match(parsed.findings[0]!.summary, /5000 bytes/);
});
test("error pages and failed metrics cannot produce successful lab scores", () => {
  for (const statusCode of [301, 404, 503, undefined]) {
    const audits = {
      ...fixture.audits,
      "network-requests": {
        details: {
          items: [{ resourceType: "Document", url: target, statusCode }],
        },
      },
    };
    assert.throws(
      () => parseReport({ ...fixture, audits }, target),
      /document response/,
    );
  }
  const audits = {
    ...fixture.audits,
    "speed-index": {
      id: "speed-index",
      numericValue: 0,
      scoreDisplayMode: "error",
    },
  };
  assert.throws(() => parseReport({ ...fixture, audits }, target));
});
test("incomplete, redirected and errored measurements never become scores", () => {
  for (const changes of [
    { audits: {} },
    { runtimeError: { code: "NO_FCP" } },
    { finalDisplayedUrl: "https://elsewhere.example/" },
    { categories: { performance: { score: null } } },
  ])
    assert.throws(() => parseReport({ ...fixture, ...changes }, target));
});
test("queue claims once, rejects malformed jobs and records sanitized failure", async (t) => {
  const id = "c123456789012345678901234";
  const job = { id, name: "lighthouse", data: { id } };
  const before = process.env.AUDIT_TARGETS;
  process.env.AUDIT_TARGETS = "5=" + target;
  t.after(() => {
    if (before === undefined) delete process.env.AUDIT_TARGETS;
    else process.env.AUDIT_TARGETS = before;
  });
  const updates: unknown[] = [];
  let createdAt = new Date(Date.now() - 121000);
  let called = 0;
  const db = {
    audit: {
      updateMany: async (args: unknown) => {
        updates.push(args);
        return { count: updates.length === 1 ? 1 : 0 };
      },
      findUniqueOrThrow: async () => ({
        repositoryId: "5",
        target,
        createdAt,
      }),
    },
  } as unknown as PrismaClient;
  await assert.rejects(processAudit(db, { ...job, data: { id, target } }));
  await assert.rejects(processAudit(db, { ...job, name: "shell" }));
  const run = async () => {
    called++;
    throw new Error("private URL");
  };
  await assert.rejects(
    processAudit(db, job, async () => {}, run),
    /Audit failed/,
  );
  assert.equal(called, 0);
  assert.match(JSON.stringify(updates[1]), /Queue deadline exceeded/);
  updates.length = 0;
  createdAt = new Date();
  await assert.rejects(
    processAudit(db, job, async () => {}, run),
    /Audit failed/,
  );
  await processAudit(db, job, async () => {}, run);
  assert.equal(called, 1);
  assert.match(JSON.stringify(updates[1]), /FAILED/);
  assert.doesNotMatch(JSON.stringify(updates), /private URL/);
});
