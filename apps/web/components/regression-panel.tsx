"use client";
import { DraftPanel } from "./draft-panel";
import { ComparisonPanel } from "./comparison-panel";
import Link from "next/link";
import { useState, useEffect } from "react";
import type { RegressionView } from "@perfpilot/shared";
import { Button } from "./ui/button";

const titles = {
  integrity: "Patch integrity",
  typecheck: "TypeScript",
  lint: "ESLint",
  project: "Project tests",
  build: "Build validation",
  functional: "Playwright interaction",
};
const colors = {
  passed: "text-emerald-700 dark:text-emerald-400",
  failed: "text-rose-700 dark:text-rose-400",
  "timed out": "text-amber-700 dark:text-amber-400",
  unsupported: "muted",
  "infrastructure error": "text-rose-700 dark:text-rose-400",
};
export function RegressionPanel({ findingId }: { findingId: string }) {
  const [data, setData] = useState<RegressionView>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const url = "/api/github/tests";
  useEffect(() => {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    async function load() {
      try {
        const res = await fetch(
          url + "?findingId=" + encodeURIComponent(findingId),
          {
            cache: "no-store",
            signal: AbortSignal.any([
              controller.signal,
              AbortSignal.timeout(60000),
            ]),
          },
        );
        if (!res.ok) throw Error();
        const view: RegressionView = await res.json();
        if (controller.signal.aborted) return;
        setData(view);
        if (
          ["PENDING", "RUNNING"].includes(view.status) ||
          view.experiments?.some((e) =>
            ["RUNNING", "PENDING"].includes(e.status),
          )
        )
          timer = setTimeout(load, 8000);
      } catch {
        if (!controller.signal.aborted) {
          setData(undefined);
          setError(
            "Unable to verify an applied revision. Check access and return to the patch.",
          );
        }
      }
    }
    void load();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [findingId, refresh]);
  async function start(compare = false) {
    if (!data) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          findingId,
          previousExperiment: compare
            ? (data.experiments?.[0]?.id ?? null)
            : undefined,
          patchId: data.patchId,
          revision: data.revision,
        }),
        signal: AbortSignal.timeout(60000),
      });
      if (res.status === 429) {
        setError("Another run is active or the hourly limit was reached.");
        return;
      }
      if (!res.ok) throw Error();
      if (!compare) setData(await res.json());
      setRefresh((n) => n + 1);
    } catch {
      setRefresh((n) => n + 1);
      setError(
        "Could not start checks. Reload and confirm the patch is still applied.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="space-y-5 p-5">
      <Link
        className="accent underline"
        href={
          "/dashboard/optimization?findingId=" + encodeURIComponent(findingId)
        }
      >
        Return to patch
      </Link>
      {error && <p role="alert">{error}</p>}
      {!data && !error && <p role="status">Checking the applied revision...</p>}
      {data && (
        <>
          <p className="muted text-sm">
            Revision {data.revision} / {data.commit.slice(0, 10)}
          </p>
          <ComparisonPanel data={data} busy={busy} start={() => start(true)} />
          {data.draft && (
            <DraftPanel
              key={data.draft.url ?? data.draft.preview?.digest ?? "blocked"}
              state={data.draft}
              findingId={findingId}
            />
          )}
          <p role="status" className="font-semibold">
            {data.eligible
              ? data.experiments?.length
                ? "Regression checks passed. See the comparison for performance results."
                : "All checks passed. Ready for performance verification."
              : data.status === "idle"
                ? data.applied === false
                  ? "Patch rolled back. Reapply to test a new revision."
                  : "No results for this revision"
                : data.status === "PENDING"
                  ? "Queued"
                  : data.status === "RUNNING"
                    ? "Running isolated checks"
                    : data.status === "CANCELLED"
                      ? "Checks cancelled"
                      : "Verification blocked"}
          </p>
          {data.outcome && (
            <p className={"font-medium capitalize " + colors[data.outcome]}>
              {data.outcome}
            </p>
          )}
          {data.status === "FAILED" && !data.checks.length && (
            <p>Check access, lockfile support and worker availability.</p>
          )}
          {data.checks.length > 0 && (
            <div className="grid gap-4 lg:grid-cols-2">
              {(["baseline", "candidate"] as const).map((variant) => (
                <section
                  className="min-w-0 rounded-lg border p-4"
                  key={variant}
                >
                  <h3 className="font-semibold capitalize">{variant}</h3>
                  {data.checks
                    .filter((c) => c.variant === variant)
                    .map((c) => (
                      <div className="mt-3 border-t pt-3" key={c.check}>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h4 className="font-medium">{titles[c.check]}</h4>
                          <span
                            className={"text-sm capitalize " + colors[c.status]}
                          >
                            {c.status}
                          </span>
                        </div>
                        <p className="my-1 text-sm">{c.detail}</p>
                        <details className="my-2 text-xs">
                          <summary className="cursor-pointer underline">
                            Command and log
                          </summary>
                          <code className="mt-2 block break-words rounded border p-2">
                            {c.command}
                          </code>
                          <p className="mt-1 break-words">{c.log}</p>
                        </details>
                        <p className="muted text-xs">
                          {c.ms} ms / Exit {c.exit ?? "unavailable"}
                        </p>
                      </div>
                    ))}
                </section>
              ))}
            </div>
          )}
          {data.applied !== false &&
            ["idle", "CANCELLED", "FAILED"].includes(data.status) && (
              <>
                <p>
                  Verify integrity, TypeScript, ESLint, tests, builds and
                  keyboard interactions in isolation. All twelve checks must
                  pass.
                </p>
                <Button disabled={busy} onClick={() => start()}>
                  {busy ? "Starting..." : "Run regression checks"}
                </Button>
              </>
            )}
        </>
      )}
    </div>
  );
}
