import type { PrismaClient } from "@prisma/client";
import { z } from "zod";
import { experiment } from "./experiment";
import { authorize } from "./test-job";
import { pairSchema } from "./regression";
import { sealReport } from "./report";

export async function processExperiment(
  db: PrismaClient,
  job: { id?: string; data: unknown },
  check = authorize,
  execute = experiment,
) {
  const { id } = z.strictObject({ id: z.string().cuid() }).parse(job.data);
  if (job.id !== id) throw new Error("Invalid experiment job");
  const claim = await db.verificationRun.updateMany({
    where: { id, status: "PENDING", revision: { not: null } },
    data: { status: "RUNNING" },
  });
  if (!claim.count) return;
  const where = { id, status: "RUNNING" as const };
  try {
    const pair = pairSchema.parse(await (await check(id, true, true)).json());
    const verify = async () => {
      await check(id, false, true);
    };
    const { summary, logs } = await execute(
      pair,
      verify,
      async (ordinal, variant, raw) => {
        const binding = "experiment:" + id + ":" + ordinal + ":" + variant;
        await db.experimentArtifact.create({
          data: {
            verificationId: id,
            ordinal,
            variant,
            sealedReport: sealReport(binding, raw),
          },
        });
      },
    );
    await verify();
    const score = summary.comparison.find((c) => c.metric === "score");
    await db.verificationRun.updateMany({
      where,
      data: {
        sessionHash: null,
        status:
          summary.conclusion === "Verification failed" ? "FAILED" : "SUCCEEDED",
        summary,
        baselineScore: score?.baseline,
        candidateScore: score?.candidate,
        reportRef:
          "sealed:" +
          sealReport("experiment-log:" + id, logs).toString("base64"),
      },
    });
  } catch {
    await db.verificationRun.updateMany({
      where,
      data: { sessionHash: null, status: "FAILED" },
    });
    throw new Error("Experiment interrupted");
  }
}
