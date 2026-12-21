import { PrismaClient } from "@prisma/client";
import { Queue } from "bullmq";
import { databaseUrl, settings, log } from "@perfpilot/config";
import { queueName } from "@perfpilot/shared";
import { createApp } from "./app";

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
const app = createApp(async () => {
  await Promise.all([db.$queryRaw`SELECT 1`, queue.getJobCounts("waiting")]);
});
const server = app.listen(port, () => log("api", "listening"));
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.once(signal, () =>
    server.close(async () => {
      await Promise.all([queue.close(), db.$disconnect()]);
    }),
  );
}
