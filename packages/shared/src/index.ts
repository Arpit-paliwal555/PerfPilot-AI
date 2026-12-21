export type Health = { service: "web" | "api"; status: "ok" | "unavailable" };
export function health(service: Health["service"], ready = true): Health {
  return { service, status: ready ? "ok" : "unavailable" };
}
export const queueName = "perfpilot-health";
export type ProbeResult = { worker: "ok" };
export function processProbe(job: { name: string }): ProbeResult {
  if (job.name !== "ping") throw new Error("Unsupported job");
  return { worker: "ok" };
}
