"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { Investigation } from "@perfpilot/shared";
import { Button } from "./ui/button";
type State = {
  rule: string;
  configured: boolean;
  report: Investigation | null;
};
export function Investigator({ id }: { id: string }) {
  const [state, setState] = useState<State>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/github/analysis?findingId=" + encodeURIComponent(id), {
      cache: "no-store",
      signal: AbortSignal.any([controller.signal, AbortSignal.timeout(30000)]),
    })
      .then(async (res) => {
        if (!res.ok) throw new Error();
        const data = await res.json();
        if (!controller.signal.aborted) setState(data);
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setError("Finding unavailable. Check repository access and refresh.");
      });
    return () => controller.abort();
  }, [id]);
  async function start() {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/github/analysis", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ findingId: id, consent: true }),
        signal: AbortSignal.timeout(185000),
      });
      if (res.status === 429)
        return setError(
          "An investigation is active or the hourly limit was reached.",
        );
      if (!res.ok) throw new Error();
      const { report } = await res.json();
      setState((prev) => prev && { ...prev, report });
    } catch {
      setError(
        "No verified report returned. Check permissions and refresh before retrying.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="space-y-4 break-words p-5">
      {error && <p role="alert">{error}</p>}
      {!state && !error && <p role="status">Checking access…</p>}
      {state?.report ? (
        <Report report={state.report} />
      ) : (
        state && (
          <>
            <p className="font-mono text-sm">{state.rule}</p>
            {state.configured ? (
              <form
                className="space-y-4"
                onSubmit={(e) => {
                  e.preventDefault();
                  void start();
                }}
              >
                <label className="block">
                  <input type="checkbox" required disabled={busy} /> I authorize
                  sending this diagnostic and up to ten selected source lines to
                  OpenAI. This may incur API charges.
                </label>
                <Button type="submit" disabled={busy}>
                  {busy ? "Investigating…" : "Investigate with OpenAI"}
                </Button>
              </form>
            ) : (
              <p>OpenAI is not configured on this server.</p>
            )}
          </>
        )
      )}
    </div>
  );
}
export function Report({ report: r }: { report: Investigation }) {
  return (
    <article className="space-y-5">
      <header>
        <p className="text-sm muted">
          Finding {r.findingId} · {r.metric}
        </p>
        <h2 className="text-xl font-semibold">{r.rule}</h2>
      </header>
      <section>
        <h3 className="font-semibold">Observed evidence</h3>
        <p>{r.observed}</p>
        <p className="break-all font-mono text-xs">
          Selected revision {r.commit}
        </p>
        <ul>
          {r.references.map((s) => (
            <li key={s.path + s.start}>
              <code>
                {s.path} · lines {s.start}–{s.end}
              </code>
            </li>
          ))}
        </ul>
      </section>
      <section>
        <h3 className="font-semibold">
          Hypothesis · {r.confidence} confidence
        </h3>
        <p>{r.hypothesis}</p>
        <p className="muted">{r.uncertainty}</p>
      </section>
      <section>
        <h3 className="font-semibold">
          Recommended action · {r.priority} priority
        </h3>
        <p>{r.fix}</p>
        <dl>
          {Object.entries({
            "Expected benefit": r.benefit,
            "Potential risks": r.risks,
            Validation: r.validation,
          }).map(([k, v]) => (
            <div key={k} className="mt-3">
              <dt className="text-sm muted">{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      </section>
      {r.references.length > 0 && (
        <Link
          className="accent underline"
          href={
            "/dashboard/optimization?findingId=" +
            encodeURIComponent(r.findingId)
          }
        >
          Review optimization
        </Link>
      )}
    </article>
  );
}
