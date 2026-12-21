import { Activity, RefreshCw } from "lucide-react";
import type { Health } from "@perfpilot/shared";
import { apiOrigin } from "../api-origin";
export const dynamic = "force-dynamic";
async function check(path: string) {
  const origin = apiOrigin();
  try {
    const response = await fetch(new URL(path, origin), {
      cache: "no-store",
      signal: AbortSignal.timeout(4000),
    });
    const data: Health = await response.json();
    return response.ok && data.service === "api" && data.status === "ok";
  } catch {
    return false;
  }
}
export default async function Page() {
  const [api, ready] = await Promise.all([check("/health"), check("/ready")]);
  return (
    <main className="mx-auto max-w-3xl px-6 py-16">
      <header className="flex gap-3 font-semibold">
        <Activity className="text-teal-300" />
        PerfPilot AI
      </header>
      <h1 className="mt-20 text-4xl font-semibold tracking-tight">
        System status
      </h1>
      <p className="mt-3 text-slate-400">
        Local development · Checked on page load
      </p>
      <dl className="my-8 divide-y divide-slate-800 rounded-xl border border-slate-800 bg-slate-900 px-6">
        {["Web server", "API", "PostgreSQL and Redis via API"].map(
          (label, i) => {
            const ok = [true, api, ready][i];
            return (
              <div key={label} className="flex justify-between gap-4 py-5">
                <dt>{label}</dt>
                <dd className={ok ? "text-teal-300" : "text-amber-300"}>
                  {ok ? "Online" : i === 2 && !api ? "Unknown" : "Unavailable"}
                </dd>
              </div>
            );
          },
        )}
      </dl>
      <form action="/">
        <button className="flex cursor-pointer gap-2 rounded-lg bg-teal-300 px-4 py-2 font-medium text-slate-950 hover:bg-teal-200">
          <RefreshCw size={18} className="mt-1" />
          Refresh status
        </button>
      </form>
    </main>
  );
}
