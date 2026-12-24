"use client";
import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import type { AuditView, LabDetails } from "@perfpilot/shared";
import { supportedFindings } from "@perfpilot/shared";
import { Button } from "./ui/button";
import { Performance } from "./performance";
import { useAccount } from "./account";

type Focus = { mode?: AuditView["mode"]; auditId?: string };
export function AuditPanel({ id, ...focus }: { id?: string } & Focus) {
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
  return <Runs key={id} id={id} {...focus} />;
}
function Runs({ id, mode: initial, auditId }: { id: string } & Focus) {
  const [rows, setRows] = useState<AuditView[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [mode, setMode] = useState<AuditView["mode"]>(initial ?? "repository");
  const [chosen, setChosen] = useState(auditId ?? "");
  const [focus, setFocus] = useState(auditId);
  useEffect(() => {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    async function load() {
      try {
        const res = await fetch(
          "/api/github/audits?repositoryId=" +
            encodeURIComponent(id) +
            (focus ? "&auditId=" + encodeURIComponent(focus) : ""),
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
        if (list.some((r) => ["RUNNING", "PENDING"].includes(r.status)))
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
  }, [id, refresh, focus]);
  const current = rows.filter((row) => row.mode === mode);
  const latest = chosen ? current.find((r) => r.id === chosen) : current[0];
  const pending = rows.find(
    (row) => row.status === "PENDING" || row.status === "RUNNING",
  );
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const target = new FormData(e.currentTarget).get("target");
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/github/audits", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(
          mode === "repository"
            ? { repositoryId: id, mode }
            : { repositoryId: id, target },
        ),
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
      setChosen("");
      setLoaded(false);
      setFocus(undefined);
      setRefresh((x) => x + 1);
    } catch {
      setError("Audit request unavailable. Check the service and refresh.");
    } finally {
      setBusy(false);
    }
  }
  const completed = current.filter((r) => r.status === "SUCCEEDED");
  const result = chosen ? completed.find((r) => r.id === chosen) : completed[0];
  const history = current
    .filter((row) => !result || row.createdAt <= result.createdAt)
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
  return (
    <>
      <form onSubmit={submit} className="panel space-y-3 p-5">
        <fieldset disabled={busy} className="space-y-3">
          <legend className="font-semibold">Audit method</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {(["repository", "url"] as const).map((value) => (
              <label
                key={value}
                className={
                  "flex cursor-pointer items-start gap-3 rounded-xl border p-4 " +
                  (mode === value
                    ? "border-[var(--purple)] bg-[color-mix(in_srgb,var(--purple)_8%,transparent)]"
                    : "")
                }
              >
                <input
                  className="mt-1"
                  type="radio"
                  name="mode"
                  checked={mode === value}
                  onChange={() => {
                    setMode(value);
                    setFocus(undefined);
                    setChosen("");
                    setError("");
                  }}
                />
                <span>
                  <span className="block font-medium">
                    {value === "repository"
                      ? "Build from GitHub"
                      : "Deployed website"}
                  </span>
                  <span className="muted text-sm">
                    {value === "repository"
                      ? "No deployment required"
                      : "Use an approved HTTPS URL"}
                  </span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        {mode === "url" && (
          <label className="block font-medium" htmlFor="target">
            Approved application URL · Repository #{id}
          </label>
        )}
        <div className="flex flex-wrap gap-3">
          {mode === "url" ? (
            <input
              type="url"
              name="target"
              id="target"
              placeholder="https://app.example.com/"
              required
              maxLength={1024}
              className="min-w-0 flex-1 rounded-md border bg-transparent px-3 py-2"
            />
          ) : (
            <p className="muted min-w-0 flex-1 text-sm">
              Measures the selected commit’s landing page in an offline
              container. Requires a root npm lockfile and a Vite build or
              Next.js static export. External APIs and fonts are unavailable.
            </p>
          )}
          <Button type="submit" disabled={!loaded || busy || !!pending}>
            Start audit
          </Button>
        </div>
        {mode === "url" && (
          <p className="text-sm muted">
            Only the approved host loads. External assets are blocked. History
            covers one URL on this revision.
          </p>
        )}
        <p role="status" className="text-sm muted">
          {busy
            ? "Submitting…"
            : !loaded
              ? "Checking access"
              : pending
                ? pending.status === "PENDING"
                  ? "Queued"
                  : (pending.stage ?? "Running Lighthouse…")
                : chosen && !latest
                  ? "This audit is unavailable. Return to recent workflows."
                  : latest?.status === "CANCELLED"
                    ? "Audit cancelled"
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
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-semibold">
              {mode === "repository" ? "Repository build" : "Deployed site"} ·{" "}
              {result.commit.slice(0, 10)}
            </h2>
            <select
              aria-label="Successful audit"
              className="max-w-full rounded-md border bg-[var(--card)] p-2 text-sm"
              value={result.id}
              onChange={(e) => setChosen(e.target.value)}
            >
              {completed.map((r) => (
                <option key={r.id} value={r.id}>
                  {new Date(r.createdAt).toLocaleString()} · {r.score}/100
                </option>
              ))}
            </select>
          </div>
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
      {result && <Diagnostics key={result.id} id={result.id} />}
    </>
  );
}

function Diagnostics({ id }: { id: string }) {
  const [data, setData] = useState<LabDetails>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const stop = new AbortController();
    fetch("/api/github/report?id=" + encodeURIComponent(id), {
      cache: "no-store",
      signal: AbortSignal.any([stop.signal, AbortSignal.timeout(30000)]),
    })
      .then(async (r) => {
        if (!r.ok) throw new Error();
        const details = await r.json();
        if (!stop.signal.aborted) setData(details);
      })
      .catch(() => {
        if (!stop.signal.aborted) setFailed(true);
      });
    return () => stop.abort();
  }, [id]);
  if (failed)
    return (
      <p role="alert">
        Could not load diagnostics. Check access and reload this page.
      </p>
    );
  if (!data) return <p role="status">Reading Lighthouse diagnostics…</p>;
  return (
    <section className="panel space-y-4 p-5">
      <h2 className="font-semibold">
        Lighthouse {data.version} · Detailed report
      </h2>
      <p className="text-sm muted">
        {data.requests} requests · {Math.round(data.bytes / 1024)} KiB
        transferred
      </p>
      {!!data.missing && (
        <p className="text-sm text-[var(--warn)]">
          {data.missing} requests failed or were blocked. Missing resources can
          affect this score.
        </p>
      )}
      {["Needs attention", "Passed checks", "Diagnostics"].map((title, i) => {
        const group = data.checks.filter((c) =>
          i === 2
            ? c.score === null
            : i === 1
              ? c.score === 1
              : c.score !== null && c.score < 1,
        );
        if (!group.length) return null;
        return (
          <details open={i === 0} key={title}>
            <summary className="cursor-pointer py-2 font-medium">
              {title} ({group.length})
            </summary>
            {group.map((c) => (
              <div
                key={c.id}
                className="flex flex-wrap justify-between gap-2 border-t py-3 text-sm"
              >
                <div className="min-w-0 break-words">
                  <p>{c.title}</p>
                  <p className="muted font-mono text-xs">{c.id}</p>
                </div>
                <p className="muted">
                  {c.value ||
                    (c.score === null
                      ? ""
                      : Math.round(c.score * 100) + "/100")}
                </p>
              </div>
            ))}
          </details>
        );
      })}
    </section>
  );
}
