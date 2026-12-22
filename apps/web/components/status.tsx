import { apiOrigin } from "../api-origin";
import { Panel } from "./panels";
import { Button } from "./ui/button";
import { RefreshCw } from "lucide-react";
type CheckResult = "Online" | "Unavailable" | "Unknown";

export async function check(
  path: "/health" | "/ready",
  request: typeof fetch = fetch,
  timeoutMs = 4000,
): Promise<CheckResult> {
  try {
    const res = await request(new URL(path, apiOrigin()), {
      cache: "no-store",
      signal: AbortSignal.timeout(timeoutMs),
      redirect: "error",
    });
    const body: unknown = await res.json();
    if (
      !body ||
      typeof body !== "object" ||
      !("service" in body) ||
      body.service !== "api" ||
      !("status" in body)
    )
      return "Unknown";
    if (res.status === 200 && body.status === "ok") return "Online";
    if (res.status === 503 && body.status === "unavailable")
      return "Unavailable";
    return "Unknown";
  } catch {
    return "Unknown";
  }
}
export async function Status() {
  const [api, ready] = await Promise.all([check("/health"), check("/ready")]);
  return (
    <Panel title="System status">
      <div className="p-5">
        <dl className="divide-y">
          {[
            ["Web server", "Online"],
            ["API", api],
            ["PostgreSQL and Redis", ready],
          ].map(([name, state]) => (
            <div
              className="flex flex-wrap justify-between gap-2 py-3 text-sm"
              key={name}
            >
              <dt>{name}</dt>
              <dd
                style={{
                  color: state === "Online" ? "var(--ok)" : "var(--warn)",
                }}
              >
                ● {state}
              </dd>
            </div>
          ))}
        </dl>
        <p className="my-4 text-sm">
          {ready === "Online" && api === "Online"
            ? "The API and its dependencies responded."
            : ready === "Unavailable"
              ? "The API reported a failed readiness check. Check the services and refresh."
              : "Some checks could not be confirmed. Check the API connection and refresh."}
        </p>
        <form>
          <Button variant="outline" type="submit">
            <RefreshCw />
            Refresh status
          </Button>
        </form>
      </div>
    </Panel>
  );
}
