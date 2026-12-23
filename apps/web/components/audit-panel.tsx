"use client";
import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import type { AuditView } from "@perfpilot/shared";
import { supportedFindings } from "@perfpilot/shared";
import { Button } from "./ui/button";
import { Performance } from "./performance";
import { useAccount } from "./account";

export function AuditPanel({ id }: { id?: string }) {
  const account = useAccount();
  if (!id || typeof account !== "object" || !account.user)
    return (
      <>
        <Link className="accent underline" href="/dashboard/repositories">
          Choose a connected repository
        </Link>
        <Performance />
      </>
    );
  return <Runs key={id} id={id} />;
}
function Runs({ id }: { id: string }) {
  const [rows, setRows] = useState<AuditView[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    async function load() {
      try {
        const res = await fetch(
          "/api/github/audits?repositoryId=" + encodeURIComponent(id),
          {
            cache: "no-store",
            signal: AbortSignal.any([
              controller.signal,
              AbortSignal.timeout(30000),
            ]),
          },
        );
        if (!res.ok) throw new Error();
        const list: AuditView[] = await res.json();
        if (controller.signal.aborted) return;
        setRows(list);
        setLoaded(true);
        if (["RUNNING", "PENDING"].includes(list[0]?.status ?? ""))
          timer = setTimeout(load, 8000);
      } catch {
        if (!controller.signal.aborted) {
          setRows([]);
          setLoaded(false);
          setError("Could not verify audit access. Refresh or sign in again.");
        }
      }
    }
    void load();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [id, refresh]);
  const latest = rows[0];
  const pending = latest?.status === "PENDING" || latest?.status === "RUNNING";
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const target = new FormData(e.currentTarget).get("target");
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/github/audits", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ repositoryId: id, target }),
        signal: AbortSignal.timeout(30000),
      });
      if (res.status === 403)
        return setError(
          "Check repository permissions and the exact approved URL.",
        );
      if (res.status === 429)
        return setError("An audit is active or the hourly limit was reached.");
      if (!res.ok) throw new Error();
      await res.json();
      setLoaded(false);
      setRefresh((x) => x + 1);
    } catch {
      setError("Audit request unavailable. Check the service and refresh.");
    } finally {
      setBusy(false);
    }
  }
  const history = rows
    .slice()
    .reverse()
    .flatMap((row) =>
      row.metrics && row.score !== null
        ? [
            {
              date: new Date(row.createdAt).toLocaleString(),
              score: row.score,
              lcpMs: Math.round(row.metrics.lcpMs),
              cls: Number(row.metrics.cls.toFixed(4)),
              inpMs: null,
            },
          ]
        : [],
    );
  const result = rows.find((row) => row.status === "SUCCEEDED");
  return (
    <>
      <form onSubmit={submit} className="panel space-y-3 p-5">
        <label className="block font-medium" htmlFor="target">
          Approved application URL · Repository #{id}
        </label>
        <div className="flex flex-wrap gap-3">
          <input
            type="url"
            name="target"
            id="target"
            placeholder="https://app.example.com/"
            required
            maxLength={1024}
            className="min-w-0 flex-1 rounded-md border bg-transparent px-3 py-2"
          />
          <Button type="submit" disabled={!loaded || busy || pending}>
            Start audit
          </Button>
        </div>
        <p className="text-sm muted">
          Only the approved host loads. External assets are blocked. History
          covers the most recently requested URL on this revision.
        </p>
        <p role="status" className="text-sm muted">
          {busy
            ? "Submitting…"
            : !loaded
              ? "Checking access"
              : pending
                ? latest.status === "PENDING"
                  ? "Queued"
                  : "Running Lighthouse…"
                : (latest?.failure ??
                  (result ? "Audit complete" : "Ready for a lab audit"))}
        </p>
        {error && <p role="alert">{error}</p>}
        <Button
          variant="outline"
          type="button"
          onClick={() => {
            setError("");
            setRefresh((x) => x + 1);
          }}
        >
          Refresh audits
        </Button>
      </form>
      {result?.metrics && (
        <section className="panel space-y-3 p-5">
          <h2 className="font-semibold">
            Latest successful lab run ·{" "}
            {new Date(result.createdAt).toLocaleString()}
          </h2>
          <div className="grid gap-3 sm:grid-cols-3">
            {Object.entries({
              "First Contentful Paint": result.metrics.fcpMs,
              "Speed Index": result.metrics.speedIndexMs,
              "Total Blocking Time": result.metrics.tbtMs,
            }).map(([label, value]) => (
              <div key={label}>
                <p className="muted text-sm">{label}</p>
                <strong>{Math.round(value)} ms</strong>
              </div>
            ))}
          </div>
          <h3>Actionable findings</h3>
          {result.findings.length ? (
            result.findings.map((f) => (
              <article key={f.rule} className="break-words border-t py-3">
                <p className="font-mono text-xs">
                  {f.severity} · {f.rule}
                </p>
                <p>{f.summary}</p>
                {supportedFindings.includes(f.rule) && (
                  <Link
                    className="accent underline"
                    href={
                      "/dashboard/analysis?findingId=" +
                      encodeURIComponent(f.id)
                    }
                  >
                    Investigate finding
                  </Link>
                )}
              </article>
            ))
          ) : (
            <p>No failing checks among the supported rules.</p>
          )}
        </section>
      )}
      <Performance history={history} />
    </>
  );
}
