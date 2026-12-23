import { Router } from "express";
import express from "express";
import { timingSafeEqual } from "node:crypto";
import { Prisma, type PrismaClient } from "@prisma/client";
import type { Queue } from "bullmq";
import { z } from "zod";
import { approved, pin, proof, auditKey } from "@perfpilot/config/dist/audit";
import {
  AccessError,
  selection,
  type Provider,
  type Session,
} from "./github/domain";
import type { Store } from "./github/store";
import type { Request } from "express";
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
  async function expire(userId: string) {
    await db.audit.updateMany({
      where: {
        userId,
        target: { not: null },
        status: { in: ["PENDING", "RUNNING"] },
        createdAt: { lt: new Date(Date.now() - 300000) },
      },
      data: {
        status: "FAILED",
        failure: "Audit deadline exceeded",
        sessionHash: null,
      },
    });
  }
  router.post("/audit-check", json, async (req, res) => {
    const { id } = z.object({ id: z.string().cuid() }).strict().parse(req.body);
    const signature = req.get("x-audit-proof") ?? "";
    if (
      !/^[a-f0-9]{64}$/.test(signature) ||
      !timingSafeEqual(Buffer.from(signature), Buffer.from(proof(id)))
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
      !approved(run.repositoryId, run.target)
    )
      throw new AccessError(403);
    const session = await store.session(run.sessionHash, key);
    if (
      !session ||
      session.user.id !== run.userId ||
      (await selected(session, run.repositoryId)).commit !== run.commit ||
      (await store.session(run.sessionHash, key))?.user.id !== run.userId
    )
      throw new AccessError(403);
    res.sendStatus(204);
  });
  router.post("/audits", json, async (req, res) => {
    const session = await requireSession(req);
    const { repositoryId, target } = z
      .object({
        repositoryId: selection.shape.id,
        target: z.string().max(1024),
      })
      .strict()
      .parse(req.body);
    if (!approved(repositoryId, target)) throw new AccessError(403);
    auditKey();
    const repo = await selected(session, repositoryId);
    await pin(target);
    await requireSession(req);
    const userId = session.user.id;
    await expire(userId);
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
          sessionHash: sessionId(req),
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
    res.status(202).json(run);
  });
  router.get("/audits", async (req, res) => {
    const session = await requireSession(req);
    const repositoryId = selection.shape.id.parse(req.query.repositoryId);
    const repo = await selected(session, repositoryId);
    await expire(session.user.id);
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
    await requireSession(req);
    // Keep charts comparable without disclosing deployment URLs.
    res.json(
      runs
        .filter((run) => run.target === runs[0]?.target)
        .map(({ target, ...run }) => {
          void target;
          return run;
        }),
    );
  });
  return router;
}
