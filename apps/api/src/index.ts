import { PrismaClient } from "@prisma/client";
import { Queue } from "bullmq";
import { databaseUrl, settings, log } from "@perfpilot/config";
import { queueName, auditQueue } from "@perfpilot/shared";
import { createApp } from "./app";
import { githubConfig } from "./github/config";
import { githubRouter } from "./github/router";
import { githubStore } from "./github/store";

const { port, connection } = settings();
const db = new PrismaClient({ datasourceUrl: databaseUrl() });
const queue = new Queue(queueName, {
  connection: {
    ...connection,
    enableOfflineQueue: false,
    maxRetriesPerRequest: 1,
  },
});
queue.on("error", (error) => log("api", "redis_error", error));
const audits = new Queue(auditQueue, {
  connection: {
    ...connection,
    enableOfflineQueue: false,
    maxRetriesPerRequest: 1,
    commandTimeout: 5000,
  },
});
audits.on("error", (error) => log("api", "audit_queue_error", error));
const app = createApp(
  async () => {
    await Promise.all([db.$queryRaw`SELECT 1`, queue.getJobCounts("waiting")]);
  },
  githubRouter(githubStore(db), githubConfig(), undefined, {
    db,
    queue: audits,
  }),
);
const server = app.listen(port, () => log("api", "listening"));
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.once(signal, () =>
    server.close(async () => {
      await Promise.all([queue.close(), audits.close(), db.$disconnect()]);
    }),
  );
}
