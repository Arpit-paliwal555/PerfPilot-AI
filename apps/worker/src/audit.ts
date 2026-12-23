import { z } from "zod";
import type { PrismaClient } from "@prisma/client";
import {
  approved,
  proof,
  repositoryTarget,
  isolatedPage,
} from "@perfpilot/config/dist/audit";
import { auditBuild, BuildError, snapshotSchema } from "./repository";
import { settings } from "@perfpilot/config";
import { parseReport, sealReport } from "./report";
import { measure } from "./runner";

async function requestCheck(id: string, snapshot = false) {
  const response = await fetch(
    "http://127.0.0.1:" + settings().port + "/api/github/audit-check",
    {
      method: "POST",
      redirect: "error",
      signal: AbortSignal.timeout(snapshot ? 120000 : 26000),
      headers: {
        origin: process.env.WEB_ORIGIN ?? "http://localhost:3000",
        "x-audit-proof": proof(snapshot ? "snapshot:" + id : id),
        "content-type": "application/json",
      },
      body: JSON.stringify(snapshot ? { id, snapshot: true } : { id }),
    },
  );
  if (snapshot && response.status === 422)
    throw new BuildError(
      "A root package-lock.json and a supported project within the file limits are required.",
    );
  if (response.status !== (snapshot ? 200 : 204))
    throw new Error("Authorization unavailable");
  return response;
}
async function verify(id: string) {
  await requestCheck(id);
}
export async function processAudit(
  db: PrismaClient,
  job: {
    name: string;
    data: unknown;
    id?: string;
    updateProgress?: (label: string) => Promise<void>;
  },
  check = verify,
  run = measure,
) {
  const { id } = z.object({ id: z.string().cuid() }).strict().parse(job.data);
  if (job.name !== "lighthouse" || job.id !== id)
    throw new Error("Invalid audit job");
  const claim = await db.audit.updateMany({
    where: { id, status: "PENDING", target: { not: null } },
    data: { status: "RUNNING" },
  });
  if (!claim.count) return;
  let failure = "Audit authorization failed";
  try {
    const row = await db.audit.findUniqueOrThrow({
      where: { id },
      select: { repositoryId: true, target: true, createdAt: true },
    });
    if (
      !row.target ||
      !row.repositoryId ||
      (row.target !== repositoryTarget &&
        !approved(row.repositoryId, row.target))
    )
      throw new Error();
    if (Date.now() - row.createdAt.getTime() > 120000) {
      failure = "Queue deadline exceeded";
      throw new Error();
    }
    const build = row.target === repositoryTarget;
    let raw: unknown;
    if (build) {
      const progress = async (label: string) => {
        await job.updateProgress?.(label);
      };
      await progress("Fetching the pinned GitHub revision");
      const response = await requestCheck(id, true);
      const snapshot = snapshotSchema.parse(await response.json());
      raw = await auditBuild(snapshot, () => check(id), progress);
    } else {
      await check(id);
      failure = "Lighthouse could not measure this page";
      raw = await run(row.repositoryId, row.target);
    }
    failure = "Lighthouse returned an incomplete page measurement";
    const { score, metrics, findings } = parseReport(
      raw,
      build ? isolatedPage : row.target,
    );
    failure = "Audit authorization expired";
    await check(id);
    failure = "Report storage failed";
    await db.audit.update({
      where: { id, status: "RUNNING" },
      data: {
        sessionHash: null,
        status: "SUCCEEDED",
        metrics,
        score,
        sealedReport: sealReport(id, raw),
        findings: { create: findings },
      },
    });
  } catch (error) {
    if (error instanceof BuildError) failure = error.message;
    await db.audit.updateMany({
      where: { id, status: "RUNNING" },
      data: { sessionHash: null, status: "FAILED", failure },
    });
    throw new Error("Audit failed");
  }
}
