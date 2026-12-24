import { workflows, cancel } from "../src/workflows";
import { compare } from "../../worker/src/experiment";
import { draftState, publish } from "../src/publication";
import { createHash } from "node:crypto";
import { startExperiment, history } from "../src/experiments";
import { processExperiment } from "../../worker/src/experiment-job";
import { openReport } from "../src/ai/evidence";
import { requiredChecks } from "@perfpilot/shared";
import { randomUUID, randomBytes } from "node:crypto";
import { sessionDigest } from "../src/github/credentials";
import assert from "node:assert/strict";
import { PrismaClient } from "@prisma/client";
import { githubStore } from "../src/github/store";
import { databaseUrl } from "@perfpilot/config";
import { proof } from "@perfpilot/config/dist/audit";
import { testsFor, regressionInput } from "../src/regression";
import { processTests } from "../../worker/src/test-job";
import type { Queue } from "bullmq";
import { review } from "../src/ai/optimization";
import { analyze } from "../src/ai/service";
import { sealReport } from "../../worker/src/report";
import type { Provider } from "../src/github/domain";

async function verify() {
  const db = new PrismaClient({ datasourceUrl: databaseUrl() });
  const store = githubStore(db);
  const key = String(8000000000000000 + randomBytes(6).readUIntBE(0, 6));
  const tokenKey = randomBytes(32);
  const sid = sessionDigest(randomUUID());
  const user = { id: key, login: "fixture" };
  const session = { user, token: randomUUID(), expires: Date.now() + 300000 };
  const item = {
    id: key,
    ownerId: key,
    installationId: key,
    name: "fixture/site",
    framework: "React" as const,
    commit: "a".repeat(40),
    sourcePaths: ["src/main.tsx"],
    accountType: "Organization",
    repositorySelection: "selected",
    defaultBranch: "main",
    isPrivate: true,
  };
  try {
    await store.login(user, session, sid, tokenKey, "none");
    const row = await db.githubSession.findUniqueOrThrow({
      where: { id: sid },
    });
    assert.ok(!Buffer.from(row.sealedToken).includes(session.token));
    assert.deepEqual(await githubStore(db).session(sid, tokenKey), session);
    await store.save(key, item, sid);
    await store.save(key, item, sid);
    assert.deepEqual((await store.read(key, [item])).selected, [item]);
    assert.equal((await store.read(key + "other", [item])).selected.length, 0);
    assert.equal((await store.read(key, [])).revoked, true);
    await store.disconnect(key + "other", key);
    assert.equal((await store.read(key, [item])).selected.length, 1);
    await store.disconnect(key, key);
    await store.disconnect(key, key);
    assert.equal(
      await db.integrationEvent.count({
        where: { repositoryId: key, action: "repository.disconnect" },
      }),
      1,
    );
    assert.equal((await store.read(key, [item])).selected.length, 0);
    await store.save(key, item, sid);
    const audit = await db.audit.create({
      data: {
        id: key,
        userId: key,
        repositoryId: key,
        commit: item.commit,
        target: "https://fixture.test/",
        findings: {
          create: {
            rule: "fixture",
            severity: "LOW",
            summary: "fixture",
            analyses: {
              create: {
                model: "fixture",
                optimizations: {
                  create: {
                    summary: "fixture",
                    patches: {
                      create: {
                        id: key,
                        revision: 1,
                        artifactRef: key,
                        tests: { create: { suite: "fixture" } },
                        verifications: { create: {} },
                        pullRequest: { create: { branch: key } },
                      },
                    },
                  },
                },
              },
            },
          },
        },
        executions: {
          create: {
            agent: "fixture",
            usage: { create: { model: "fixture", requestId: key } },
          },
        },
      },
    });
    assert.equal(audit.status, "PENDING");
    process.env.AUDIT_KEY = randomBytes(32).toString("hex");
    const rule = "image-delivery-insight";
    const scriptRule = "unused-javascript";
    const lab = {
      finalUrl: "https://fixture.test/",
      audits: {
        [scriptRule]: {
          id: scriptRule,
          score: 0,
          details: {
            items: [
              { url: "https://fixture.test/chart.js", wastedBytes: 1024 },
            ],
          },
        },
        "total-blocking-time": { id: "total-blocking-time", numericValue: 500 },
        [rule]: {
          id: rule,
          score: 0,
          details: { items: [{ url: "https://fixture.test/banner.jpg" }] },
        },
        "largest-contentful-paint": {
          id: "largest-contentful-paint",
          numericValue: 3000,
        },
      },
    };
    await db.audit.update({
      where: { id: key },
      data: { status: "SUCCEEDED", sealedReport: sealReport(key, lab) },
    });
    const finding = await db.auditFinding.create({
      data: {
        auditId: key,
        status: "SUCCEEDED",
        severity: "HIGH",
        rule,
        summary: "fixture",
      },
    });
    const provider: Provider = {
      async discover() {
        return [item];
      },
      async login() {
        return session;
      },
      async inspect(_session, _repo, request) {
        assert.equal(request?.commit, item.commit);
        request?.visit("src/main.tsx", '<img src="/banner.jpg" />');
        return item;
      },
    };
    const params = {
      db,
      findingId: finding.id,
      provider,
      session,
      access: async () => item,
    };
    const never = async () => {
      throw new Error("Unexpected model call");
    };
    await assert.rejects(
      analyze(
        {
          ...params,
          session: {
            ...session,
            user: { id: key + "other", login: "fixture" },
          },
        },
        never,
      ),
      { status: 403 },
    );
    await assert.rejects(
      analyze(params, async () => {
        throw new Error("Timeout");
      }),
      { status: 503 },
    );
    const result = await analyze(params, async () => ({
      requestId: undefined,
      inputTokens: undefined,
      outputTokens: undefined,
      output: {
        references: ["S0"],
        confidence: "medium",
        priority: "high",
        hypothesis: "The banner may be oversized.",
        fix: "Serve responsive images.",
        benefit: "Reduce transfer time.",
        risks: "Compression may reduce quality.",
        validation: "Repeat the audit at mobile width.",
      },
    }));
    assert.deepEqual(await analyze(params, never), result);
    const script = await db.auditFinding.create({
      data: {
        auditId: key,
        status: "SUCCEEDED",
        severity: "HIGH",
        rule: scriptRule,
        summary: "fixture",
      },
    });

    const findingId = script.id;
    const progress = async () =>
      (await workflows(db, key, [item])).find(
        (row) => row.findingId === findingId,
      );
    assert.deepEqual(await workflows(db, key + "other", [item]), []);
    assert.deepEqual(
      await workflows(db, key, [{ ...item, commit: "f".repeat(40) }]),
      [],
    );
    assert.equal((await progress())?.step, "Investigation");
    await db.aIAnalysis.create({
      data: {
        findingId,
        model: "fixture",
        explanation: "Loading scripts may compete for bandwidth.",
        status: "SUCCEEDED",
        report: {
          rule: scriptRule,
          findingId,
          commit: item.commit,
          references: [{ path: "src/main.tsx", start: 2, end: 2 }],
        },
      },
    });
    let source =
      'export const App=()=> (\n<script async src="/chart.js"></script>\n)';
    const ctx = {
      ...params,
      findingId,
      provider: {
        ...provider,
        inspect: async (...args: Parameters<Provider["inspect"]>) => {
          args[2]?.visit("src/main.tsx", source);
          return item;
        },
      },
    };
    const generate = { findingId, action: "generate", consent: true } as const;
    await assert.rejects(
      review(
        { ...ctx, access: async () => ({ ...item, commit: "b".repeat(40) }) },
        generate,
        never,
      ),
      { status: 403 },
    );
    let accessChecks = 0;
    await assert.rejects(
      review(
        {
          ...ctx,
          access: async () =>
            ++accessChecks === 1 ? item : { ...item, commit: "b".repeat(40) },
        },
        generate,
        never,
      ),
      { status: 403 },
    );
    assert.equal(
      await db.modelUsageLog.count({
        where: { execution: { auditId: key, agent: "optimizer" } },
      }),
      0,
    );
    await assert.rejects(review(ctx, generate, never), { status: 503 });
    assert.equal((await progress())?.status, "Failed");
    const draft = await review(ctx, generate, async () => ({
      output: {
        choice: "E0",
        explanation: "This competes with page resources.",
        impact: "Paint may occur sooner.",
      },
      inputTokens: 20,
      outputTokens: 11,
      requestId: undefined,
    }));
    assert.ok(draft);
    await assert.rejects(
      review({
        ...ctx,
        session: { ...session, user: { ...user, id: key + "other" } },
      }),
      { status: 403 },
    );
    await assert.rejects(
      review({
        ...ctx,
        access: async () => ({ ...item, commit: "b".repeat(40) }),
      }),
      { status: 403 },
    );
    assert.deepEqual(await review(ctx, generate, never), draft);
    const stored = await db.codePatch.findUniqueOrThrow({
      where: { id: draft.id },
    });
    assert.ok(!stored.artifactRef.includes("chart.js"));
    const command = {
      findingId,
      id: draft.id,
      revision: 1,
      action: "apply",
    } as const;
    source += " ";
    await assert.rejects(review(ctx, command), { status: 422 });
    source = source.slice(0, -1);
    const race = await Promise.allSettled([
      review(ctx, command),
      review(ctx, command),
    ]);
    const winner = race.find((r) => r.status === "fulfilled");
    assert.ok(winner);
    assert.equal(race.find((r) => r.status === "rejected")?.reason.status, 422);
    const applied = winner.value;
    assert.equal(applied?.applied, true);
    assert.deepEqual(await review(ctx), applied);
    assert.ok(applied);
    assert.equal((await progress())?.step, "Tests");
    const queued: string[] = [];
    const queue = {
      add: async (name: string, payload: { id: string }) => {
        assert.equal(name, "regression");
        assert.deepEqual(Object.keys(payload), ["id"]);
        queued.push(payload.id);
      },
    } as unknown as Queue;
    const request = { queue, sessionHash: sid, userId: key };
    const firstTest = await testsFor(db, applied, request);
    assert.equal((await progress())?.status, "Queued");
    assert.ok(firstTest.runId);
    await assert.rejects(
      cancel(db, key + "other", item, "tests", firstTest.runId),
      { status: 422 },
    );
    await cancel(db, key, item, "tests", firstTest.runId);
    await assert.rejects(cancel(db, key, item, "tests", firstTest.runId), {
      status: 422,
    });
    assert.equal((await progress())?.status, "Cancelled");
    queued.length = 0;
    const pending = await testsFor(db, applied, request);
    assert.deepEqual(await testsFor(db, applied, request), pending);
    const id = pending.runId;
    assert.ok(id);
    assert.deepEqual(queued, [id]);
    const sourceProvider = {
      ...ctx.provider,
      inspect: async (...args: Parameters<Provider["inspect"]>) => {
        args[2]?.snapshot?.({
          "src/main.tsx": Buffer.from(source).toString("base64"),
        });
        return item;
      },
    };
    const input = (snapshot: boolean, signature: string) =>
      regressionInput(
        db,
        sourceProvider,
        store,
        tokenKey,
        ctx.access,
        { id, snapshot },
        signature,
      );
    await assert.rejects(input(true, "bad"), { status: 403 });
    await processTests(
      db,
      { id, data: { id } },
      async (runId, snapshot) => {
        const pair = await input(
          snapshot,
          proof("tests:" + snapshot + ":" + runId),
        );
        return pair ? Response.json(pair) : new Response(null, { status: 204 });
      },
      async (pair, verify) => {
        await verify();
        assert.equal(
          Buffer.from(pair.replacement, "base64").toString(),
          source.replace(" async ", ' async fetchPriority="low" '),
        );
        return {
          logs: { fixture: "private fixture log" },
          checks: [
            {
              variant: "candidate",
              check: "project",
              ms: 10,
              status: "failed",
              exit: 1,
              detail: "Test failure",
              command: "node --test",
              log: "exit 1",
            },
          ],
        };
      },
    );
    const failed = await testsFor(db, applied);
    assert.equal(failed.eligible, false);
    assert.equal(failed.outcome, "failed");
    assert.equal(failed.status, "FAILED");
    assert.equal(failed.checks[0]?.exit, 1);
    assert.ok(!JSON.stringify(failed).includes("private fixture log"));
    const record = await db.testRun.findUniqueOrThrow({ where: { id } });
    assert.ok(
      record.reportRef?.startsWith("sealed:") &&
        !record.reportRef.includes("private fixture log"),
    );
    await assert.rejects(review(ctx, command), { status: 422 });

    await assert.rejects(startExperiment(db, applied, queue, key, sid, null), {
      status: 422,
    });
    const green = (["baseline", "candidate"] as const).flatMap((variant) =>
      requiredChecks.map((check) => ({
        variant,
        check,
        status: "passed" as const,
        command: "fixture",
        ms: 1,
        exit: 0,
        detail: "fixture",
        log: "fixture",
      })),
    );
    await db.testRun.update({
      where: { id },
      data: {
        status: "SUCCEEDED",
        exitCode: 0,
        reportRef:
          "sealed:" +
          sealReport("regression:" + id, { checks: green }).toString("base64"),
      },
    });
    const experiments: string[] = [];
    assert.equal((await progress())?.step, "Benchmark");
    const experimentQueue = {
      add: async (name: string, body: { id: string }) => {
        assert.equal(name, "experiment");
        experiments.push(body.id);
      },
    } as unknown as Queue;
    await startExperiment(db, applied, experimentQueue, key, sid, null);
    await startExperiment(db, applied, experimentQueue, key, sid, null);
    assert.equal(experiments.length, 1);
    const first = experiments[0]!;
    const job = { id: first, data: { id: first } };
    const auth = async (runId: string, snapshot: boolean) => {
      const result = await regressionInput(
        db,
        sourceProvider,
        store,
        tokenKey,
        ctx.access,
        { id: runId, snapshot, experiment: true },
        proof("experiment:" + snapshot + ":" + runId),
      );
      return result
        ? Response.json(result)
        : new Response(null, { status: 204 });
    };
    await assert.rejects(
      processExperiment(db, job, auth, async (_pair, verify, save) => {
        await verify();
        await save(1, "baseline", { test: "private fixture" });
        throw new Error("interrupted fixture");
      }),
      /interrupted/,
    );
    const [interrupted] = await history(db, applied);
    assert.equal(interrupted?.status, "FAILED");
    assert.equal(interrupted?.completed, 1);
    const artifact = await db.experimentArtifact.findFirstOrThrow({
      where: { verificationId: first },
    });
    assert.deepEqual(
      openReport("experiment:" + first + ":1:baseline", artifact.sealedReport),
      { test: "private fixture" },
    );
    assert.equal(
      (await db.verificationRun.findUniqueOrThrow({ where: { id: first } }))
        .sessionHash,
      null,
    );
    await startExperiment(db, applied, experimentQueue, key, sid, first);
    const second = experiments[1]!;
    await processExperiment(
      db,
      { id: second, data: { id: second } },
      auth,
      async () => ({
        summary: {
          conclusion: "Verification failed",
          checks: [],
          reason: "Fixture failed",
          comparison: [],
          samples: [],
        },
        logs: {},
      }),
    );
    assert.equal((await history(db, applied)).length, 2);

    process.env.GITHUB_DRAFTS = "true";
    assert.ok(
      (await draftState(ctx, applied, (await history(db, applied))[0], true))
        ?.blocked,
    );
    await startExperiment(db, applied, experimentQueue, key, sid, second);
    const third = experiments[2]!;
    await processExperiment(
      db,
      { id: third, data: { id: third } },
      auth,
      async (_pair, _verify, save) => {
        const samples = (
          [
            "baseline",
            "candidate",
            "candidate",
            "baseline",
            "baseline",
            "candidate",
          ] as const
        ).map((variant, i) => ({
          variant,
          ordinal: i + 1,
          score: 90,
          lcpMs: variant === "baseline" ? 2000 : 1600,
          fcpMs: 1200,
          tbtMs: 40,
          cls: 0,
          speedIndexMs: 1450,
        }));
        for (const r of samples)
          await save(r.ordinal, r.variant, { fixture: true });
        return {
          summary: { ...compare(samples), samples, checks: green },
          logs: {},
        };
      },
    );
    assert.equal((await progress())?.step, "Draft");
    const measured = (await history(db, applied))[0]!.summary!;
    await db.verificationRun.update({
      where: { id: third },
      data: {
        summary: {
          ...measured,
          samples: measured.samples.map((r) => ({ ...r, lcpMs: 2000 })),
        },
      },
    });
    assert.equal((await progress())?.status, "Failed");
    assert.ok(
      (await draftState(ctx, applied, (await history(db, applied))[0], true))
        ?.blocked,
    );
    const neutral = measured.samples.map((r) => ({ ...r, lcpMs: 2000 }));
    await db.verificationRun.update({
      where: { id: third },
      data: { summary: { ...measured, ...compare(neutral), samples: neutral } },
    });
    assert.match((await progress())!.detail, /No meaningful change/);
    assert.ok(
      (await draftState(ctx, applied, (await history(db, applied))[0], true))
        ?.blocked,
    );
    await db.verificationRun.update({
      where: { id: third },
      data: { summary: measured },
    });
    const preview = (
      await draftState(ctx, applied, (await history(db, applied))[0], true)
    )?.preview;
    assert.ok(preview);
    assert.match(preview.body, /lcpMs .*2000 .*1600/);
    const inputDraft = {
      findingId,
      digest: preview.digest,
      approveBranchAndDraft: true as const,
    };
    const head = "b".repeat(40);
    const mock = {
      ...ctx,
      provider: {
        ...ctx.provider,
        draftRequest: async (_token: string, route: string) => {
          if (route.includes("/git/commits/"))
            return { tree: { sha: item.commit } };
          if (route.includes("/git/trees/"))
            return {
              truncated: false,
              tree: [
                {
                  path: applied.path,
                  mode: "100644",
                  sha: createHash("sha1")
                    .update("blob " + Buffer.byteLength(source) + "\0" + source)
                    .digest("hex"),
                },
              ],
            };
          if (route.endsWith("/git/trees") || route.endsWith("/git/commits"))
            return { sha: head };
          throw new Error("Injected network interruption");
        },
      },
    };
    await assert.rejects(
      publish(mock, { ...inputDraft, digest: "0".repeat(64) }),
      { status: 422 },
    );
    await assert.rejects(publish(mock, inputDraft), { status: 503 });
    const failedDraft = await db.pullRequest.findUniqueOrThrow({
      where: { patchId: applied.id },
    });
    assert.equal(failedDraft.status, "FAILED");
    assert.equal(failedDraft.headSha, head);
    assert.equal((await progress())?.status, "Failed");
    let attempts = 0;
    const retry = {
      ...ctx,
      provider: {
        ...ctx.provider,
        draftRequest: async (_token: string, route: string) => {
          if (route.endsWith("/pulls") && route.startsWith("GET")) return [];
          if (route.endsWith("/git/refs")) return {};
          if (route.includes("/git/ref/")) return { object: { sha: head } };
          assert.ok(route.endsWith("/pulls"));
          attempts++;
          if (attempts === 1) throw Error("PR unavailable");
          return {
            id: Number(key),
            number: 1,
            state: "open",
            draft: true,
            head: {
              sha: head,
              ref: failedDraft.branch,
              repo: { id: Number(key) },
            },
            base: { ref: "main", sha: item.commit },
          };
        },
      },
    };
    await assert.rejects(publish(retry, inputDraft), { status: 503 });
    assert.equal((await progress())?.status, "Failed");
    const published = await publish(retry, inputDraft);
    assert.deepEqual(await publish(retry, inputDraft), published);
    assert.equal(attempts, 2);
    assert.equal((await progress())?.status, "Completed");
    await db.pullRequest.delete({ where: { id: failedDraft.id } });
    const restored = await review(ctx, {
      ...command,
      revision: 2,
      action: "rollback",
    });
    assert.equal(restored?.applied, false);
    assert.equal(restored?.revision, 3);
    assert.equal(
      await db.agentExecution.count({
        where: {
          agent: "optimizer",
          auditId: key,
          status: "SUCCEEDED",
          usage: { some: { inputTokens: 20 } },
        },
      }),
      1,
    );
    const executions = await db.agentExecution.findMany({
      where: { findingKey: finding.id },
      include: { usage: true },
    });
    assert.equal(executions.length, 2);
    assert.deepEqual(executions.map((row) => row.status).sort(), [
      "FAILED",
      "SUCCEEDED",
    ]);
    assert.ok(
      executions.every(
        (row) =>
          row.effort === "high" &&
          row.rationale &&
          row.model === row.usage[0]?.model,
      ),
    );
    await assert.rejects(
      db.audit.update({ where: { id: key }, data: { score: 101 } }),
    );
    await assert.rejects(
      db.modelUsageLog.update({
        where: { requestId: key },
        data: { inputTokens: -1 },
      }),
    );
    await assert.rejects(db.audit.delete({ where: { id: key } }), {
      code: "P2003",
    });
    assert.equal(
      await store.delivery(key, { installationId: key, removed: [key] }),
      true,
    );
    assert.equal(
      await store.delivery(key, { installationId: key, removed: [key] }),
      false,
    );
    assert.equal((await store.read(key, [item])).selected.length, 0);
    assert.equal(
      (await db.repository.findUniqueOrThrow({ where: { id: key } })).status,
      "REVOKED",
    );
    await store.disconnect(key);
    assert.equal(await store.session(sid, tokenKey), undefined);
    await assert.rejects(store.save(key, item, sid), { status: 401 });
    assert.equal(
      await db.integrationEvent.count({ where: { deliveryId: key } }),
      1,
    );
    assert.equal(await db.audit.count({ where: { id: key } }), 1);
    await db.pullRequest.delete({ where: { patchId: key } });
    await db.audit.delete({ where: { id: key } });
    assert.equal(
      await db.modelUsageLog.count({ where: { requestId: key } }),
      0,
    );
    console.log("Onboarding database fixture passed");
  } finally {
    try {
      await db.pullRequest.deleteMany({
        where: { OR: [{ patchId: key }, { approvedBy: key }] },
      });
      await db.audit.deleteMany({ where: { id: key } });
      await db.gitHubInstallation.deleteMany({ where: { id: key } });
      await db.user.deleteMany({ where: { id: key } });
      await db.integrationEvent.deleteMany({
        where: {
          OR: [{ actorId: { in: [key, key + "other"] } }, { deliveryId: key }],
        },
      });
      await db.webhookDelivery.deleteMany({ where: { id: key } });
    } finally {
      await db.$disconnect();
    }
  }
}
verify().catch((error: unknown) => {
  const line =
    error instanceof Error
      ? error.stack?.match(/onboarding\.ts:(\d+)/)?.[1]
      : undefined;
  console.error("Onboarding database check failed", line ?? "unknown");
  process.exitCode = 1;
});
