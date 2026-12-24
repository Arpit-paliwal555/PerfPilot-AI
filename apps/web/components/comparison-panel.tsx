"use client";
import { useState } from "react";
import {
  BarChart,
  Bar,
  ResponsiveContainer,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
} from "recharts";
import {
  metricNames,
  type MetricName,
  type ExperimentView,
} from "@perfpilot/shared";
import { Button } from "./ui/button";

const labels: Record<MetricName, string> = {
  score: "Score",
  lcpMs: "LCP",
  fcpMs: "FCP",
  tbtMs: "TBT",
  cls: "CLS",
  speedIndexMs: "Speed Index",
};
function value(k: MetricName, n: number, signed = false) {
  const rounded = Number(n.toFixed(k === "cls" ? 4 : 2));
  return (
    (signed && rounded > 0 ? "+" : "") +
    rounded +
    (k === "cls" || k === "score" ? "" : " ms")
  );
}
export function ComparisonPanel({
  data,
  busy,
  start,
}: {
  data: {
    eligible: boolean;
    experiments?: Array<
      Omit<ExperimentView, "revision"> & { revision?: number }
    >;
  };
  busy?: boolean;
  start?: () => void;
}) {
  const [chosen, setChosen] = useState("");
  const [metric, setMetric] = useState<MetricName>("score");
  const history = data.experiments ?? [];
  const active = history.some(
    (r) => r.status === "RUNNING" || r.status === "PENDING",
  );
  const run = history.find((e) => e.id === chosen) ?? history[0];
  if (!data.eligible && !run) return null;
  const s = run?.summary;
  const env = s?.environment;
  const baseline = s?.samples.filter((r) => r.variant === "baseline") ?? [];
  const modified = s?.samples.filter((r) => r.variant === "candidate") ?? [];
  const bars = baseline.map((b, i) => ({
    pair: "Pair " + (i + 1),
    Baseline: b[metric],
    Modified: modified[i]?.[metric],
  }));
  return (
    <section className="min-w-0 space-y-4 rounded-xl border p-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold">Before and after</h3>
          <p className="muted text-sm">
            Three matched pairs on the offline homepage
          </p>
        </div>
        {data.eligible && start && (
          <Button
            disabled={busy || active}
            onClick={() => {
              setChosen("");
              start();
            }}
          >
            {active ? "Experiment active" : "Run comparison"}
          </Button>
        )}
      </header>
      {run && (
        <>
          {start && (
            <select
              className="max-w-full rounded-md border bg-[var(--card)] p-2 text-sm"
              aria-label="Experiment history"
              value={run.id}
              onChange={(e) => setChosen(e.target.value)}
            >
              {history.map((h) => (
                <option value={h.id} key={h.id}>
                  {new Date(h.createdAt).toLocaleString()} / Revision{" "}
                  {h.revision} / {h.summary?.conclusion ?? h.status}
                </option>
              ))}
            </select>
          )}
          <div
            role="status"
            className="space-y-1 border-l-2 border-[var(--purple)] pl-3"
          >
            <h4 className="font-semibold">
              {s?.conclusion ??
                (run.status === "FAILED"
                  ? "Verification failed"
                  : run.status === "CANCELLED"
                    ? "Cancelled"
                    : run.status === "PENDING"
                      ? "Queued"
                      : "Checking builds and measuring")}
            </h4>
            <p className="text-sm">
              {s?.reason ??
                (run.status === "FAILED"
                  ? "Run interrupted. Check repository access, session and worker availability."
                  : "Fresh verification must pass before measurements start.")}
            </p>
            <p className="muted text-xs">
              {run.completed}/6 reports saved
              {s &&
                " / " +
                  s.checks.filter((c) => c.status === "passed").length +
                  "/12 checks passed"}
            </p>
          </div>
          {s?.checks.some((c) => c.status !== "passed") && (
            <ul className="text-sm">
              {s.checks
                .filter((c) => c.status !== "passed")
                .map((c) => (
                  <li key={c.variant + c.check}>
                    {c.variant} / {c.check} / {c.status} / {c.detail}
                  </li>
                ))}
            </ul>
          )}
          {s && s.comparison.length > 0 && (
            <>
              <div
                className="overflow-x-auto"
                tabIndex={0}
                role="region"
                aria-label="Median comparison"
              >
                <table className="w-full whitespace-nowrap text-right text-sm tabular-nums">
                  <caption className="pb-3 text-left">
                    Medians and ranges. Change = modified minus baseline.
                  </caption>
                  <thead>
                    <tr>
                      {[
                        "Metric",
                        "Baseline",
                        "Modified",
                        "Change",
                        "Change %",
                        "Range before / after",
                        "Threshold",
                      ].map((x) => (
                        <th key={x} className="px-2 py-2 first:text-left">
                          {x}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {s.comparison.map((c) => (
                      <tr key={c.metric} className="border-t">
                        <th className="p-2 text-left">{labels[c.metric]}</th>
                        <td className="px-2">{value(c.metric, c.baseline)}</td>
                        <td className="px-2">{value(c.metric, c.candidate)}</td>
                        <td className="px-2">
                          {value(c.metric, c.delta, true)}
                        </td>
                        <td className="px-2">
                          {c.percent === null
                            ? "N/A"
                            : (c.percent > 0 ? "+" : "") +
                              c.percent.toFixed(1) +
                              "%"}
                        </td>
                        <td className="px-2">
                          {value(c.metric, c.baselineRange)} /{" "}
                          {value(c.metric, c.candidateRange)}
                        </td>
                        <td className="px-2">{value(c.metric, c.threshold)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="muted text-xs">
                Higher scores are better. Lower timings and CLS are better.
                Range is maximum minus minimum. Percentages require a nonzero
                baseline. These lab results do not establish statistical
                significance.
              </p>
              <select
                className="rounded-md border bg-[var(--card)] p-2"
                aria-label="Chart metric"
                value={metric}
                onChange={(e) => setMetric(e.target.value as MetricName)}
              >
                {metricNames.map((k) => (
                  <option key={k} value={k}>
                    {labels[k]}
                  </option>
                ))}
              </select>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={bars}>
                    <XAxis dataKey="pair" />
                    <YAxis width={50} />
                    <Tooltip contentStyle={{ background: "var(--card)" }} />
                    <Legend />
                    <Bar
                      isAnimationActive={false}
                      dataKey="Baseline"
                      fill="#8993ae"
                    />
                    <Bar
                      isAnimationActive={false}
                      dataKey="Modified"
                      fill="#9972ef"
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </>
          )}
          {!!s?.samples.length && (
            <details>
              <summary className="cursor-pointer">
                Individual Lighthouse runs
              </summary>
              <div className="overflow-x-auto">
                <table className="w-full whitespace-nowrap text-right text-sm tabular-nums">
                  <thead>
                    <tr>
                      <th>Run</th>
                      {metricNames.map((k) => (
                        <th key={k} className="p-2">
                          {labels[k]}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {s.samples.map((r) => (
                      <tr key={r.ordinal}>
                        <th>
                          {r.ordinal} /{" "}
                          {r.variant === "candidate" ? "Modified" : "Baseline"}
                        </th>
                        {metricNames.map((k) => (
                          <td className="p-2" key={k}>
                            {value(k, r[k])}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          )}
          {env && (
            <p className="muted text-xs">
              Lighthouse {env.lighthouse} / Chrome {env.chrome} /{" "}
              {env.formFactor} / {env.throttling} / {env.cpus} CPUs /{" "}
              {env.memoryMiB} MiB / Worker {env.platform} {env.node} /
              Configuration {env.fingerprint.slice(0, 12)}
            </p>
          )}
        </>
      )}
    </section>
  );
}
