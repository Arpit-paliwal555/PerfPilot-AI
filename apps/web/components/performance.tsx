import {
  Gauge,
  Timer,
  MousePointerClick,
  PanelsTopLeft,
  ChartSpline,
} from "lucide-react";
import type { AuditSample } from "@perfpilot/shared";
import { Empty, Panel } from "./panels";
import { Trend } from "./trend";
export function Performance({ history = [] }: { history?: AuditSample[] }) {
  const sample = history.at(-1);
  const metrics = [
    {
      name: "Performance score",
      icon: Gauge,
      value: sample?.score,
      unit: "/ 100",
      color: "var(--purple)",
    },
    {
      name: "Largest Contentful Paint",
      icon: Timer,
      value: sample?.lcpMs,
      unit: "ms",
      color: "var(--ok)",
    },
    {
      name: "Interaction to Next Paint",
      icon: MousePointerClick,
      value: sample?.inpMs,
      unit: "ms",
      color: "var(--warn)",
    },
    {
      name: "Cumulative Layout Shift",
      icon: PanelsTopLeft,
      value: sample?.cls,
      unit: "",
      color: "light-dark(#2256bc,#80acff)",
    },
  ];
  return (
    <>
      <dl className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map(({ name, icon: Icon, value, unit, color }) => (
          <div key={name} className="panel p-5">
            <dt className="flex items-center gap-2 text-sm muted">
              <Icon size={18} style={{ color }} />
              {name}
            </dt>
            <dd className="mt-4 flex items-baseline gap-2 text-3xl font-semibold tabular-nums">
              {value ?? "—"}
              <span className="muted text-xs font-normal">
                {value == null ? (sample ? "Unavailable" : "No data") : unit}
              </span>
            </dd>
          </div>
        ))}
      </dl>
      <Panel title="Lighthouse audit history">
        {history.length ? (
          <Trend history={history} />
        ) : (
          <Empty icon={ChartSpline} title="No performance history">
            Completed audits will appear here. Trends require at least two
            measurements.
          </Empty>
        )}
      </Panel>
    </>
  );
}
