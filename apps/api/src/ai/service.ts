import { Prisma, type PrismaClient } from "@prisma/client";
import type { SelectedRepository } from "@perfpilot/shared";
import { supportedFindings } from "@perfpilot/shared";
import { AccessError, type Provider, type Session } from "../github/domain";
import {
  openReport,
  evidence,
  validate,
  type Source,
  type Evidence,
} from "./evidence";
import { apiClient, investigate, plan } from "./agent";

export type RequestContext = {
  db: PrismaClient;
  findingId: string;
  provider: Provider;
  session: Session;
  access: (id: string) => Promise<SelectedRepository>;
};
export async function analyze(
  { db, findingId, provider, session, access }: RequestContext,
  generate: (e: Evidence) => ReturnType<typeof investigate> = (e) =>
    investigate(e, apiClient()),
) {
  const finding = await db.auditFinding.findFirst({
    where: {
      id: findingId,
      status: "SUCCEEDED",
      audit: { userId: session.user.id, status: "SUCCEEDED" },
    },
    select: {
      rule: true,
      audit: {
        select: {
          id: true,
          repositoryId: true,
          commit: true,
          sealedReport: true,
        },
      },
    },
  });
  if (!finding?.audit.repositoryId) throw new AccessError(403);
  const { audit, rule } = finding;
  const repositoryId = finding.audit.repositoryId;
  if (!audit.sealedReport || !supportedFindings.includes(rule))
    throw new AccessError(422);
  async function current() {
    const repo = await access(repositoryId);
    if (repo.commit !== audit.commit) throw new AccessError(403);
    return repo;
  }
  const repo = await current();
  const existing = await db.aIAnalysis.findFirst({
    where: { findingId, status: "SUCCEEDED", report: { not: Prisma.DbNull } },
    select: { report: true },
  });
  if (existing) return existing.report;
  if (
    (await db.agentExecution.count({
      where: {
        agent: "root-cause",
        audit: { userId: session.user.id },
        createdAt: { gt: new Date(Date.now() - 3600000) },
      },
    })) >= 10
  )
    throw new AccessError(429);
  const report = openReport(audit.id, audit.sealedReport);
  const files: Source[] = [];
  const inspected = await provider.inspect(session, repo, {
    commit: audit.commit,
    visit: (path, source) => files.push({ path, source }),
  });
  if (
    inspected.commit !== repo.commit ||
    inspected.id !== repo.id ||
    inspected.framework !== repo.framework
  )
    throw new AccessError(403);
  const context = evidence(report, rule, files);
  const config = plan(context);
  const since = new Date(Date.now() - 240000);
  await db.agentExecution.updateMany({
    where: {
      findingKey: findingId,
      status: "RUNNING",
      createdAt: { lt: since },
    },
    data: { status: "FAILED", finishedAt: new Date() },
  });
  const execution = await db.agentExecution
    .create({
      data: {
        auditId: audit.id,
        agent: "root-cause",
        findingKey: findingId,
        ...config,
        status: "RUNNING",
        startedAt: new Date(),
      },
    })
    .catch((err) => {
      if (
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === "P2002"
      )
        throw new AccessError(429);
      throw err;
    });
  let usage: {
    requestId?: string;
    inputTokens?: number;
    outputTokens?: number;
  } = {};
  try {
    await current();
    const cached = await db.aIAnalysis.findFirst({
      where: { findingId, status: "SUCCEEDED", report: { not: Prisma.DbNull } },
      select: { report: true },
    });
    if (cached) {
      await db.agentExecution.update({
        where: { id: execution.id },
        data: { status: "CANCELLED", finishedAt: new Date() },
      });
      return cached.report;
    }
    const { output, ...observed } = await generate(context);
    usage = observed;
    const result = validate(output, context, findingId, audit.commit, rule);
    await current();
    await db.$transaction([
      db.aIAnalysis.create({
        data: {
          findingId,
          model: config.model,
          explanation: result.hypothesis,
          report: result,
          status: "SUCCEEDED",
        },
      }),
      db.agentExecution.update({
        where: { id: execution.id, status: "RUNNING" },
        data: {
          status: "SUCCEEDED",
          finishedAt: new Date(),
          usage: {
            create: { ...usage, status: "SUCCEEDED", model: config.model },
          },
        },
      }),
    ]);
    return result;
  } catch (err) {
    await db.agentExecution.update({
      where: { id: execution.id },
      data: {
        status: "FAILED",
        finishedAt: new Date(),
        usage: { create: { ...usage, status: "FAILED", model: config.model } },
      },
    });
    if (err instanceof AccessError) throw err;
    throw new AccessError(503);
  }
}
