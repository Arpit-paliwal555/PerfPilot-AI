"use client";
import Link from "next/link";
import { useState, useEffect } from "react";
import type { RegressionView } from "@perfpilot/shared";
import { Button } from "./ui/button";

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
        if (["PENDING", "RUNNING"].includes(view.status))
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
  async function start() {
    if (!data) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          findingId,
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
      setData(await res.json());
      setRefresh((n) => n + 1);
    } catch {
      setData(undefined);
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
          <p role="status" className="font-semibold">
            {data.eligible
              ? "All checks passed. Ready for performance verification."
              : data.status === "idle"
                ? "No results for this revision"
                : data.status === "PENDING"
                  ? "Queued"
                  : data.status === "RUNNING"
                    ? "Running isolated checks"
                    : "Verification blocked"}
          </p>
          {data.status === "FAILED" && !data.checks.length && (
            <p>
              Run interrupted. Check access, lockfile support and worker
              availability.
            </p>
          )}
          {data.checks.length > 0 && (
            <div className="grid gap-4 lg:grid-cols-2">
              {(["baseline", "candidate"] as const).map((variant) => (
                <section className="rounded-lg border p-4" key={variant}>
                  <h3 className="font-semibold capitalize">{variant}</h3>
                  {data.checks
                    .filter((c) => c.variant === variant)
                    .map((c) => (
                      <div className="mt-3 border-t pt-3" key={c.check}>
                        <p className="capitalize">
                          {c.check} / {c.status}
                        </p>
                        <p className="text-sm">{c.detail}</p>
                        <p className="muted text-xs">
                          {c.ms} ms / Exit {c.exit ?? "unavailable"}
                        </p>
                      </div>
                    ))}
                </section>
              ))}
            </div>
          )}
          {["idle", "FAILED"].includes(data.status) && (
            <>
              <p>
                Run Node tests, static builds and Playwright homepage checks
                offline on both versions. All six checks are required.
              </p>
              <Button disabled={busy} onClick={start}>
                {busy ? "Starting..." : "Run regression checks"}
              </Button>
            </>
          )}
        </>
      )}
    </div>
  );
}
