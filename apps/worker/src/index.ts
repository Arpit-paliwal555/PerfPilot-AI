import { processExperiment } from "./experiment-job";
import { processTests } from "./test-job";
import { Worker } from "bullmq";
import { PrismaClient } from "@prisma/client";
import { auditQueue, processProbe, queueName } from "@perfpilot/shared";
import { settings, log } from "@perfpilot/config";
import { processAudit } from "./audit";
const db = new PrismaClient();
const audits = new Worker(
  auditQueue,
  (job) =>
    job.name === "experiment"
      ? processExperiment(db, job)
      : job.name === "regression"
        ? processTests(db, job)
        : processAudit(db, job),
  {
    connection: settings().connection,
    concurrency: 1,
    maxStalledCount: 0,
  },
);
audits.on("error", (error) => log("worker", "audit_queue_error", error));
audits.on("failed", () => log("worker", "audit_failed", new Error()));
const worker = new Worker(queueName, async (job) => processProbe(job), {
  connection: settings().connection,
});
worker.on("ready", () => log("worker", "ready"));
worker.on("error", (error) => log("worker", "redis_error", error));
worker.on("failed", (_, error) => log("worker", "job_failed", error));
for (const signal of ["SIGINT", "SIGTERM"])
  process.once(signal, async () => {
    await Promise.all([worker.close(), audits.close()]);
    await db.$disconnect();
  });
