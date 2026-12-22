import { Queue, QueueEvents } from "bullmq";
import { settings } from "@perfpilot/config";
import { queueName, type ProbeResult } from "@perfpilot/shared";
import assert from "node:assert/strict";

async function verify() {
  const { connection, port } = settings();
  const response = await fetch("http://127.0.0.1:" + port + "/ready", {
    signal: AbortSignal.timeout(5000),
  });
  assert.equal(response.status, 200);
  const queue = new Queue<null, ProbeResult>(queueName, { connection });
  const events = new QueueEvents(queueName, { connection });
  try {
    await events.waitUntilReady();
    const job = await queue.add("ping", null, {
      removeOnComplete: 50,
      removeOnFail: 50,
    });
    assert.deepEqual(await job.waitUntilFinished(events, 10000), {
      worker: "ok",
    });
    console.log("Readiness and worker probe passed");
  } finally {
    await Promise.all([queue.close(), events.close()]);
  }
}
const deadline = setTimeout(() => {
  console.error("Service check timed out");
  process.exit(1);
}, 20000);
verify()
  .then(() => clearTimeout(deadline))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
