import { apiOrigin } from "../api-origin";
import { Panel } from "./panels";
import { Button } from "./ui/button";
import { RefreshCw } from "lucide-react";
async function check(path: string) {
  try {
    const res = await fetch(new URL(path, apiOrigin()), {
      cache: "no-store",
      signal: AbortSignal.timeout(4000),
      redirect: "error",
    });
    const body = await res.json();
    return res.ok && body?.service === "api" && body?.status === "ok";
  } catch {
    return false;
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
            ["API", api ? "Online" : "Unavailable"],
            [
              "PostgreSQL and Redis",
              ready ? "Online" : api ? "Unavailable" : "Unknown",
            ],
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
          {ready && api
            ? "The API and its dependencies responded."
            : "Check the API and Docker services, then refresh."}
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
