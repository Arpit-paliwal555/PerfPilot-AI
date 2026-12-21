import { Worker } from "bullmq";
import { processProbe, queueName } from "@perfpilot/shared";
import { settings, log } from "@perfpilot/config";
const worker = new Worker(queueName, async (job) => processProbe(job), {
  connection: settings().connection,
});
worker.on("ready", () => log("worker", "ready"));
worker.on("error", (error) => log("worker", "redis_error", error));
worker.on("failed", (_, error) => log("worker", "job_failed", error));
for (const signal of ["SIGINT", "SIGTERM"])
  process.once(signal, () => worker.close());
