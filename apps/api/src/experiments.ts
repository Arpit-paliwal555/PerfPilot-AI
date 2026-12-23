import { Prisma, type PrismaClient } from "@prisma/client";
import type { Queue } from "bullmq";
import type {
  ExperimentView,
  ExperimentSummary,
  PatchReview,
} from "@perfpilot/shared";
import { AccessError } from "./github/domain";
import { testsFor } from "./regression";

export async function history(
  db: PrismaClient,
  patch: PatchReview,
): Promise<ExperimentView[]> {
  const where = { patchId: patch.id, revision: { not: null } };
  await db.verificationRun.updateMany({
    where: {
      ...where,
      status: { in: ["PENDING", "RUNNING"] },
      createdAt: { lt: new Date(Date.now() - 2700000) },
    },
    data: { status: "FAILED", sessionHash: null },
  });
  const rows = await db.verificationRun.findMany({
    where,
    select: {
      id: true,
      revision: true,
      createdAt: true,
      status: true,
      summary: true,
      _count: { select: { artifacts: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 20,
  });
  return rows.map((row) => ({
    id: row.id,
    revision: row.revision!,
    createdAt: row.createdAt.toISOString(),
    status: row.status,
    completed: row._count.artifacts,
    summary: row.summary as ExperimentSummary | null,
  }));
}

export async function startExperiment(
  db: PrismaClient,
  patch: PatchReview,
  queue: Queue,
  userId: string,
  sessionHash: string,
  previous: string | null,
) {
  const gate = await testsFor(db, patch);
  if (!gate.eligible) throw new AccessError(422);
  await history(db, patch);
  const id = await db
    .$transaction(
      async (tx) => {
        const owner = {
          optimization: { analysis: { finding: { audit: { userId } } } },
        };
        if (
          !(await tx.codePatch.count({
            where: {
              ...owner,
              NOT: {
                pullRequest: {
                  is: {
                    status: "PENDING",
                    updatedAt: { gt: new Date(Date.now() - 300000) },
                  },
                },
              },
              id: patch.id,
              revision: patch.revision,
              status: "SUCCEEDED",
            },
          }))
        )
          throw new AccessError(403);
        const last = await tx.verificationRun.findFirst({
          where: { patchId: patch.id, revision: { not: null } },
          orderBy: { createdAt: "desc" },
          select: { id: true, status: true },
        });
        if (
          (last?.id ?? null) !== previous ||
          last?.status === "PENDING" ||
          last?.status === "RUNNING"
        )
          return null;
        const mine = { patch: owner, revision: { not: null } };
        if (
          (await tx.verificationRun.count({
            where: {
              ...mine,
              status: { in: ["PENDING", "RUNNING"] },
              createdAt: { gt: new Date(Date.now() - 2700000) },
            },
          })) ||
          (await tx.verificationRun.count({
            where: {
              ...mine,
              createdAt: { gt: new Date(Date.now() - 3600000) },
            },
          })) >= 3
        )
          throw new AccessError(429);
        return (
          await tx.verificationRun.create({
            data: { patchId: patch.id, revision: patch.revision, sessionHash },
          })
        ).id;
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    )
    .catch((e) => {
      if (
        e instanceof Prisma.PrismaClientKnownRequestError &&
        ["P2034", "P2002"].includes(e.code)
      )
        throw new AccessError(429);
      throw e;
    });
  if (!id) return;
  try {
    await queue.add(
      "experiment",
      { id },
      { jobId: id, attempts: 1, removeOnComplete: 100, removeOnFail: 100 },
    );
  } catch {
    await db.verificationRun.updateMany({
      where: { id, status: "PENDING" },
      data: { status: "FAILED", sessionHash: null },
    });
    throw new AccessError(503);
  }
}
