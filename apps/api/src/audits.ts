import { workflows, cancellation, cancel } from "./workflows";
import { approval, draftState, publish } from "./publication";
import { testsFor, regressionInput } from "./regression";
import { history, startExperiment } from "./experiments";
import { Router } from "express";
import express from "express";
import { timingSafeEqual } from "node:crypto";
import { Prisma, type PrismaClient } from "@prisma/client";
import type { Queue } from "bullmq";
import { z } from "zod";
import {
  approved,
  pin,
  proof,
  auditKey,
  repositoryTarget,
} from "@perfpilot/config/dist/audit";
import { openReport } from "./ai/evidence";
import { labDetails } from "./lab-details";
import {
  AccessError,
  selection,
  type Provider,
  type Session,
} from "./github/domain";
import type { Store } from "./github/store";
import type { Request } from "express";
import { review, change } from "./ai/optimization";
import { analyze } from "./ai/service";

export type AuditServices = { db: PrismaClient; queue: Queue };
export function auditRoutes(
  { db, queue }: AuditServices,
  store: Store,
  provider: Provider,
  key: Buffer,
  requireSession: (req: Request) => Promise<Session>,
  sessionId: (req: Request) => string,
) {
  const router = Router();
  const json = express.json({ limit: "2kb", inflate: false });
  async function selected(session: Session, id: string) {
    const live = await provider.discover(session);
    const access = await store.read(session.user.id, live);
    const repo = access.selected.find((item) => item.id === id);
    if (!repo || session.expires <= Date.now()) throw new AccessError(403);
    return repo;
  }
  const findingKey = z.string().cuid();
  async function patchContext(req: Request, findingId: string) {
    const session = await requireSession(req);
    return {
      session,
      db,
      provider,
      findingId,
      access: async (id: string) => {
        const repo = await selected(session, id);
        if ((await requireSession(req)).user.id !== session.user.id)
          throw new AccessError(403);
        return repo;
      },
    };
  }
  router.post("/regression-check", json, async (req, res) => {
    const pair = await regressionInput(
      db,
      provider,
      store,
      key,
      selected,
      req.body,
      req.get("x-audit-proof") ?? "",
    );
    if (pair) res.json(pair);
    else res.sendStatus(204);
  });
  router.get("/workflows", async (req, res) => {
    const session = await requireSession(req);
    const live = await provider.discover(session);
    const access = await store.read(session.user.id, live);
    await expire(db, session.user.id);
    const items = await workflows(db, session.user.id, access.selected);
    if ((await requireSession(req)).user.id !== session.user.id)
      throw new AccessError(403);
    res.json({ items, revoked: access.revoked });
  });
  router.post("/cancel", json, async (req, res) => {
    const session = await requireSession(req);
    const { repositoryId, kind, id } = cancellation.parse(req.body);
    const repo = await selected(session, repositoryId);
    if ((await requireSession(req)).user.id !== session.user.id)
      throw new AccessError(403);
    await cancel(db, session.user.id, repo, kind, id);
    res.sendStatus(204);
  });
  router.post("/draft", json, async (req, res) => {
    const input = approval.parse(req.body);
    res.json(await publish(await patchContext(req, input.findingId), input));
  });
  router.get("/tests", async (req, res) => {
    const context = await patchContext(
      req,
      findingKey.parse(req.query.findingId),
    );
    const patch = await review(context);
    if (!patch) throw new AccessError(422);
    const gate = patch.applied
      ? await testsFor(db, patch)
      : {
          patchId: patch.id,
          revision: patch.revision,
          commit: patch.commit,
          runId: null,
          status: "idle",
          outcome: null,
          checks: [],
          eligible: false,
        };
    const experiments = await history(db, patch);
    res.json({
      ...gate,
      applied: patch.applied,
      experiments,
      draft: await draftState(context, patch, experiments[0], gate.eligible),
    });
  });
  router.post("/tests", json, async (req, res) => {
    const input = z
      .strictObject({
        findingId: findingKey,
        previousExperiment: z.string().cuid().nullable().optional(),
        patchId: z.string().cuid(),
        revision: z.number().int().positive(),
      })
      .parse(req.body);
    const context = await patchContext(req, input.findingId);
    const patch = await review(context);
    if (
      !patch?.applied ||
      patch.id !== input.patchId ||
      patch.revision !== input.revision
    )
      throw new AccessError(422);
    if (input.previousExperiment !== undefined) {
      await startExperiment(
        db,
        patch,
        queue,
        context.session.user.id,
        sessionId(req),
        input.previousExperiment,
      );
      res.sendStatus(204);
      return;
    }
    res.status(202).json(
      await testsFor(db, patch, {
        queue,
        sessionHash: sessionId(req),
        userId: context.session.user.id,
      }),
    );
  });
  router.get("/optimization", async (req, res) => {
    const context = await patchContext(
      req,
      findingKey.parse(req.query.findingId),
    );
    res.json({
      patch: await review(context),
      configured: !!process.env.OPENAI_API_KEY,
    });
  });
  router.post("/optimization", json, async (req, res) => {
    const command = change.parse(req.body);
    const context = await patchContext(req, command.findingId);
    res.json({ patch: await review(context, command) });
  });
  router.get("/analysis", async (req, res) => {
    const session = await requireSession(req);
    const finding = await db.auditFinding.findFirst({
      where: {
        id: findingKey.parse(req.query.findingId),
        audit: { userId: session.user.id, status: "SUCCEEDED" },
      },
      select: {
        rule: true,
        audit: { select: { repositoryId: true, commit: true } },
        analyses: {
          where: { status: "SUCCEEDED", report: { not: Prisma.DbNull } },
          select: { report: true },
          take: 1,
        },
      },
    });
    if (
      !finding?.audit.repositoryId ||
      (await selected(session, finding.audit.repositoryId)).commit !==
        finding.audit.commit
    )
      throw new AccessError(403);
    await requireSession(req);
    res.json({
      rule: finding.rule,
      configured: !!process.env.OPENAI_API_KEY,
      report: finding.analyses[0]?.report ?? null,
    });
  });
  router.post("/analysis", json, async (req, res) => {
    const session = await requireSession(req);
    const { findingId } = z
      .strictObject({ findingId: findingKey, consent: z.literal(true) })
      .parse(req.body);
    if (!process.env.OPENAI_API_KEY) throw new AccessError(503);
    const report = await analyze({
      db,
      provider,
      session,
      findingId,
      access: async (id) => {
        const repo = await selected(session, id);
        if ((await requireSession(req)).user.id !== session.user.id)
          throw new AccessError(403);
        return repo;
      },
    });
    res.json({ report });
  });
  router.post("/audit-check", json, async (req, res) => {
    const { id, snapshot } = z
      .object({ id: z.string().cuid(), snapshot: z.literal(true).optional() })
      .strict()
      .parse(req.body);
    const signature = req.get("x-audit-proof") ?? "";
    if (
      !/^[a-f0-9]{64}$/.test(signature) ||
      !timingSafeEqual(
        Buffer.from(signature),
        Buffer.from(proof(snapshot ? "snapshot:" + id : id)),
      )
    )
      throw new AccessError(403);
    const run = await db.audit.findUnique({
      where: { id },
      select: {
        sessionHash: true,
        repositoryId: true,
        userId: true,
        target: true,
        commit: true,
        status: true,
      },
    });
    if (
      !run?.sessionHash ||
      !run.repositoryId ||
      run.status !== "RUNNING" ||
      !run.target ||
      (run.target !== repositoryTarget &&
        !approved(run.repositoryId, run.target))
    )
      throw new AccessError(403);
    const session = await store.session(run.sessionHash, key);
    if (!session || session.user.id !== run.userId) throw new AccessError(403);
    const repo = await selected(session, run.repositoryId);
    if (
      repo.commit !== run.commit ||
      (await store.session(run.sessionHash, key))?.user.id !== run.userId
    )
      throw new AccessError(403);
    if (snapshot) {
      if (run.target !== repositoryTarget) throw new AccessError(403);
      let files: Record<string, string> | undefined;
      const project = await provider.inspect(session, repo, {
        commit: run.commit,
        visit: () => {},
        snapshot: (data) => {
          files = data;
        },
      });
      if (
        !files ||
        project.commit !== run.commit ||
        project.id !== repo.id ||
        project.framework !== repo.framework ||
        (await store.session(run.sessionHash, key))?.user.id !== run.userId
      )
        throw new AccessError(403);
      res.json({ files, framework: repo.framework });
      return;
    }
    res.sendStatus(204);
  });
  router.post("/audits", json, async (req, res) => {
    const session = await requireSession(req);
    const input = auditRequest.parse(req.body);
    const { repositoryId } = input;
    const target = "mode" in input ? repositoryTarget : input.target;
    if (!("mode" in input) && !approved(repositoryId, target))
      throw new AccessError(403);
    auditKey();
    const repo = await selected(session, repositoryId);
    if (target !== repositoryTarget) await pin(target);
    await requireSession(req);
    const run = await enqueueAudit(
      { db, queue },
      session,
      repo,
      target,
      sessionId(req),
    );
    res.status(202).json(run);
  });
  router.get("/report", async (req, res) => {
    const session = await requireSession(req);
    const run = await db.audit.findFirst({
      where: {
        id: z.string().cuid().parse(req.query.id),
        userId: session.user.id,
        status: "SUCCEEDED",
      },
      select: {
        repositoryId: true,
        commit: true,
        sealedReport: true,
        id: true,
      },
    });
    if (
      !run?.repositoryId ||
      !run.sealedReport ||
      (await selected(session, run.repositoryId)).commit !== run.commit
    )
      throw new AccessError(403);
    await requireSession(req);
    res.json(labDetails(openReport(run.id, run.sealedReport)));
  });
  router.get("/audits", async (req, res) => {
    const session = await requireSession(req);
    const repositoryId = selection.shape.id.parse(req.query.repositoryId);
    const repo = await selected(session, repositoryId);
    await expire(db, session.user.id);
    const runs = await db.audit.findMany({
      where: {
        userId: session.user.id,
        repositoryId,
        commit: repo.commit,
        target: { not: null },
      },
      orderBy: { createdAt: "desc" },
      take: 20,
      select: {
        target: true,
        id: true,
        repositoryId: true,
        commit: true,
        status: true,
        createdAt: true,
        score: true,
        metrics: true,
        failure: true,
        findings: {
          select: { id: true, rule: true, severity: true, summary: true },
        },
      },
    });
    const active = runs.find((r) => r.status === "RUNNING");
    const stage = active
      ? (await queue.getJob(active.id).catch(() => undefined))?.progress
      : undefined;
    await requireSession(req);
    const requested =
      req.query.auditId === undefined
        ? undefined
        : z.string().cuid().parse(req.query.auditId);
    const urlTarget =
      runs.find((r) => r.id === requested && r.target !== repositoryTarget)
        ?.target ?? runs.find((r) => r.target !== repositoryTarget)?.target;
    res.json(
      runs
        .filter(
          (run) => run.target === repositoryTarget || run.target === urlTarget,
        )
        .map(({ target, ...run }) => {
          return {
            ...run,
            mode: target === repositoryTarget ? "repository" : "url",
            stage:
              active?.id === run.id && typeof stage === "string"
                ? stage
                : undefined,
          };
        }),
    );
  });
  return router;
}
export const auditRequest = z.union([
  z.strictObject({
    repositoryId: selection.shape.id,
    mode: z.literal("repository"),
  }),
  z.strictObject({
    repositoryId: selection.shape.id,
    target: z.string().max(1024),
  }),
]);

async function expire(db: PrismaClient, userId: string) {
  await db.audit.updateMany({
    where: {
      userId,
      target: { not: null },
      status: { in: ["PENDING", "RUNNING"] },
      createdAt: { lt: new Date(Date.now() - 900000) },
    },
    data: {
      status: "FAILED",
      failure: "Audit deadline exceeded",
      sessionHash: null,
    },
  });
}

export async function enqueueAudit(
  { db, queue }: AuditServices,
  session: Session,
  repo: { id: string; commit: string },
  target: string,
  digest: string,
) {
  const repositoryId = repo.id;
  const userId = session.user.id;
  await expire(db, userId);
  if (
    (await db.audit.count({
      where: {
        userId,
        createdAt: { gt: new Date(Date.now() - 3600000) },
        target: { not: null },
      },
    })) >= 10
  )
    throw new AccessError(429);
  const run = await db.audit
    .create({
      data: {
        userId,
        repositoryId,
        target,
        commit: repo.commit,
        sessionHash: digest,
      },
      select: { id: true, status: true },
    })
    .catch((e) => {
      if (
        e instanceof Prisma.PrismaClientKnownRequestError &&
        e.code === "P2002"
      )
        throw new AccessError(429);
      throw e;
    });
  try {
    await queue.add(
      "lighthouse",
      { id: run.id },
      {
        jobId: run.id,
        attempts: 1,
        removeOnComplete: 100,
        removeOnFail: 100,
      },
    );
  } catch {
    await db.audit.updateMany({
      where: { id: run.id, status: "PENDING" },
      data: {
        status: "FAILED",
        failure: "Queue unavailable",
        sessionHash: null,
      },
    });
    throw new AccessError(503);
  }
  return run;
}
