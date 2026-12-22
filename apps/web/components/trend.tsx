"use client";
import { useState } from "react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";
import type { AuditSample } from "@perfpilot/shared";
export function Trend({ history }: { history: AuditSample[] }) {
  const [limit, setLimit] = useState(10);
  const rows = history.slice(-limit);
  return (
    <div className="p-5">
      <label className="text-sm">
        Show{" "}
        <select
          className="rounded-md border bg-[var(--card)] p-2"
          value={limit}
          onChange={(e) => setLimit(Number(e.target.value))}
        >
          {[5, 10, 30].map((n) => (
            <option key={n} value={n}>
              Last {n} audits
            </option>
          ))}
        </select>
      </label>
      {rows.length > 1 ? (
        <div className="my-4 h-56">
          <ResponsiveContainer>
            <AreaChart data={rows}>
              <CartesianGrid stroke="var(--line)" vertical={false} />
              <XAxis dataKey="date" stroke="var(--muted)" fontSize={12} />
              <YAxis domain={[0, 100]} stroke="var(--muted)" width={38} />
              <Tooltip contentStyle={{ background: "var(--card)" }} />
              <Area
                dataKey="score"
                name="Performance score"
                isAnimationActive={false}
                dot
                stroke="var(--purple)"
                fill="var(--wash)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <p className="my-4">A second audit is needed to show a trend.</p>
      )}
      <details>
        <summary>Score history as a table</summary>
        <table className="mt-2 w-full text-left">
          <thead>
            <tr>
              <th>Audit date</th>
              <th>Score</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => (
              <tr key={i}>
                <td>{row.date}</td>
                <td>{row.score}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}
