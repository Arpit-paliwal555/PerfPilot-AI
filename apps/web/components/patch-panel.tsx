"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { PatchReview } from "@perfpilot/shared";
import { Button } from "./ui/button";

function message(status: number) {
  if (status === 422)
    return "No safe edit was established, or the review changed. Reload to check the current revision.";
  if (status === 401 || status === 403)
    return "Sign in and verify repository access and the selected commit.";
  if (status === 429)
    return "Another request is active or the hourly limit was reached.";
  return "Optimization unavailable. Check service availability and OpenAI configuration.";
}
export function PatchPanel({ findingId }: { findingId: string }) {
  const [patch, setPatch] = useState<PatchReview | null>(null);
  const [configured, setConfigured] = useState(false);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const [consent, setConsent] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const res = await fetch(
          "/api/github/optimization?findingId=" + encodeURIComponent(findingId),
          {
            cache: "no-store",
            signal: AbortSignal.any([
              controller.signal,
              AbortSignal.timeout(60000),
            ]),
          },
        );
        if (!res.ok) {
          setError(message(res.status));
          return;
        }
        const body = await res.json();
        if (!controller.signal.aborted) {
          setPatch(body.patch);
          setConfigured(body.configured);
        }
      } catch {
        if (!controller.signal.aborted) setError(message(503));
      } finally {
        if (!controller.signal.aborted) setBusy(false);
      }
    }
    void load();
    return () => controller.abort();
  }, [findingId]);
  async function submit() {
    setBusy(true);
    setError("");
    try {
      const body = patch
        ? {
            findingId,
            action: patch.applied ? "rollback" : "apply",
            id: patch.id,
            revision: patch.revision,
          }
        : { findingId, action: "generate", consent };
      const res = await fetch("/api/github/optimization", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(180000),
      });
      if (!res.ok) {
        if ([401, 403, 422].includes(res.status)) {
          setPatch(null);
          setConfigured(false);
        }
        setError(message(res.status));
        return;
      }
      setPatch((await res.json()).patch);
    } catch {
      setError(message(503));
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="panel min-w-0 space-y-5 p-5">
      <p className="muted text-sm">
        Applying or rolling back edits affects the isolated working tree only.
        Publishing requires a separate approval.
      </p>
      {busy && <p role="status">Checking optimization evidence...</p>}
      {error && <p role="alert">{error}</p>}
      {patch ? (
        <article className="space-y-5">
          <p role="status" className="accent">
            {patch.applied ? "Applied in isolation" : "Proposed change"} /
            Revision {patch.revision}
          </p>
          <h2 className="text-xl font-semibold">{patch.plan}</h2>
          <p>{patch.observed}</p>
          <p className="font-mono text-xs break-all">{patch.commit}</p>
          <h3 className="font-semibold">
            1 file changed / {patch.path} / Line {patch.line}
          </h3>
          {(
            [
              ["Original code", patch.before],
              ["Modified code", patch.after],
            ] as const
          ).map(([label, code], i) => (
            <div key={label}>
              <h4>{label}</h4>
              <pre
                tabIndex={0}
                aria-label={label}
                className={
                  "mt-2 overflow-x-auto rounded-lg border p-3 text-sm " +
                  (i ? "bg-emerald-500/10" : "bg-rose-500/10")
                }
              >
                <code>
                  {i ? "+ " : "- "}
                  {code}
                </code>
              </pre>
            </div>
          ))}
          <dl className="space-y-3">
            {Object.entries({
              "AI explanation": patch.explanation,
              "Expected impact": patch.impact,
              "Risk assessment": patch.risk,
              "Known limitations":
                "The audit may reflect a different build. Run functional checks and repeat Lighthouse before publishing.",
            }).map(([key, text]) => (
              <div key={key}>
                <dt className="font-semibold">{key}</dt>
                <dd>{text}</dd>
              </div>
            ))}
          </dl>
          <Button disabled={busy} onClick={submit}>
            {patch.applied ? "Roll back patch" : "Apply in isolation"}
          </Button>
          {patch.applied && (
            <Link
              className="block accent underline"
              href={
                "/dashboard/tests?findingId=" + encodeURIComponent(findingId)
              }
            >
              Test this revision
            </Link>
          )}
        </article>
      ) : configured ? (
        <div className="space-y-4">
          <label className="flex items-start gap-3">
            <input
              type="checkbox"
              className="mt-1"
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
            />
            I authorize sending this diagnostic and redacted candidate edits to
            OpenAI for a patch proposal. API charges may apply.
          </label>
          <Button disabled={!consent || busy} onClick={submit}>
            Generate patch
          </Button>
        </div>
      ) : (
        !busy && !error && <p>OpenAI is not configured on this server.</p>
      )}
    </section>
  );
}
