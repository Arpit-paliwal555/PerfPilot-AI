"use client";
import type { RegressionView } from "@perfpilot/shared";
import { useState } from "react";
import { Button } from "./ui/button";

export function DraftPanel({
  state,
  findingId,
}: {
  state: NonNullable<RegressionView["draft"]>;
  findingId: string;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [link, setLink] = useState(state.url);
  const p = state.preview;
  if (link)
    return (
      <a className="accent underline" href={link} rel="noreferrer">
        View pull request on GitHub
      </a>
    );
  if (!p) return <p className="muted">{state.blocked}</p>;
  async function approve() {
    if (!p || busy) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/github/draft", {
        method: "POST",
        headers: { "content-type": "application/json" },
        signal: AbortSignal.timeout(180000),
        body: JSON.stringify({
          findingId,
          digest: p.digest,
          approveBranchAndDraft: true,
        }),
      });
      if (!res.ok) {
        setError(
          res.status === 429
            ? "Publishing is already in progress. Refresh to check status."
            : res.status === 403 || res.status === 401
              ? "Check GitHub access, installation permissions and the default branch."
              : "Could not confirm publication. A branch or draft may exist. Reload to review before retrying.",
        );
        return;
      }
      setLink((await res.json()).url);
    } catch {
      setError("Publication status unknown. Refresh before retrying.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="space-y-3 rounded-lg border p-4">
      <h2 className="font-semibold">Review draft pull request</h2>
      <p className="break-all">
        {p.repository} / {p.base}
      </p>
      <pre className="whitespace-pre-wrap break-all text-xs">
        <span className="text-red-600 dark:text-red-300">- {p.before}</span>
        {"\n"}
        <span className="text-emerald-700 dark:text-emerald-300">
          + {p.after}
        </span>
      </pre>
      <h3>{p.title}</h3>
      <pre className="whitespace-pre-wrap break-words text-sm">{p.body}</pre>
      <p>
        Approval publishes this edit on a dedicated perfpilot/ branch and shares
        the above evidence with repository readers. GitHub workflows may run. No
        merge is requested.
      </p>
      <Button disabled={busy} onClick={approve}>
        {busy ? "Publishing..." : "Approve branch push and draft PR"}
      </Button>
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
