"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { WorkflowItem } from "@perfpilot/shared";
import { useAccount } from "./account";
import { Button } from "./ui/button";
const stages = [
  "Audit",
  "Investigation",
  "Optimization",
  "Tests",
  "Benchmark",
  "Draft",
];
function destination(item: WorkflowItem) {
  const page = {
    Audit: "audit",
    Investigation: "analysis",
    Optimization: "optimization",
    Tests: "tests",
    Benchmark: "tests",
    Draft: "pull-request",
  }[item.step];
  return (
    "/dashboard/" +
    page +
    "?" +
    (page === "audit"
      ? new URLSearchParams({
          id: item.repositoryId,
          mode: item.mode,
          auditId: item.auditId,
        })
      : new URLSearchParams({ findingId: item.findingId! }))
  );
}
export function Workflows() {
  const account = useAccount();
  if (typeof account !== "object" || !account.user) return null;
  return <History key={account.user.id} />;
}
function History() {
  const [refresh, setRefresh] = useState(0);
  const [items, setItems] = useState<WorkflowItem[]>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    async function load() {
      try {
        const res = await fetch("/api/github/workflows", {
          cache: "no-store",
          signal: AbortSignal.any([
            controller.signal,
            AbortSignal.timeout(28000),
          ]),
        });
        if (!res.ok) throw Error();
        const data: { items: WorkflowItem[]; revoked: boolean } =
          await res.json();
        if (controller.signal.aborted) return;
        if (!Array.isArray(data.items)) throw Error();
        setItems(data.items);
        setError(
          data.revoked
            ? "Repository access changed. Reconnect to continue."
            : "",
        );
        if (
          data.items.some(
            (x) => x.status === "Queued" || x.status === "Running",
          )
        )
          timer = setTimeout(load, 12000);
      } catch {
        if (!controller.signal.aborted) {
          setItems([]);
          setError(
            "Cannot load workflows. Check GitHub access, sign-in and service availability.",
          );
        }
      }
    }
    void load();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [refresh]);
  async function cancel(item: WorkflowItem) {
    setBusy(true);
    try {
      const res = await fetch("/api/github/cancel", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          ...item.cancel,
          repositoryId: item.repositoryId,
        }),
        signal: AbortSignal.timeout(28000),
      });
      setNotice(
        res.ok
          ? "Queued work cancelled."
          : "Could not cancel. The worker may have started.",
      );
    } catch {
      setNotice("Unable to confirm cancellation. Check the latest status.");
    } finally {
      setRefresh((n) => n + 1);
      setBusy(false);
    }
  }
  return (
    <section aria-label="Recent workflows" className="panel space-y-4 p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">Recent workflows</h2>
        <Button
          variant="outline"
          disabled={busy}
          onClick={() => {
            setNotice("");
            setRefresh((n) => n + 1);
          }}
        >
          Refresh progress
        </Button>
      </div>
      {error && (
        <p role="alert">
          {error}{" "}
          <Link className="underline" href="/dashboard/repositories">
            Manage access
          </Link>
        </p>
      )}
      {notice && <p role="status">{notice}</p>}
      {!items ? (
        <p role="status">Checking saved progress...</p>
      ) : !items.length && !error ? (
        <Link className="accent underline" href="/dashboard/repositories">
          Select a repository to start an audit
        </Link>
      ) : null}
      <div className="max-h-[32rem] space-y-4 overflow-y-auto">
        {items?.map((item) => (
          <article
            className="space-y-2 border-t pt-4 text-sm"
            key={item.auditId + ":" + item.findingId}
          >
            <div className="flex flex-wrap justify-between gap-2">
              <h3 className="break-all font-semibold">
                {item.repository} / {item.commit.slice(0, 8)}
              </h3>
              <span
                className={
                  item.status === "Failed" ? "text-rose-500" : "accent"
                }
              >
                {item.step} · {item.status}
              </span>
            </div>
            <p className="muted break-words">
              {new Date(item.started).toLocaleString()} ·{" "}
              {item.mode === "url" ? "Deployed site" : "Repository build"}{" "}
              {item.rule} {item.score != null && " / " + item.score + "/100"}
            </p>
            <ol className="flex flex-wrap gap-2 text-xs">
              {stages.map((s, i) => (
                <li
                  key={s}
                  aria-current={item.step === s ? "step" : undefined}
                  className={item.step === s ? "accent font-semibold" : "muted"}
                >
                  {i + 1}. {s}
                </li>
              ))}
            </ol>
            <p>{item.detail}</p>
            <div className="flex flex-wrap items-center gap-4">
              <Link className="accent underline" href={destination(item)}>
                Open {item.step.toLowerCase()}
              </Link>
              {item.findingId && (
                <Link
                  className="underline"
                  href={destination({ ...item, step: "Audit" })}
                >
                  Audit evidence
                </Link>
              )}
              {item.cancel && (
                <Button
                  variant="outline"
                  disabled={busy}
                  onClick={() => cancel(item)}
                >
                  Cancel queued work
                </Button>
              )}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
