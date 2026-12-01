import { useState } from "react";
import {
  Activity,
  CalendarDays,
  CircleDot,
  Fingerprint,
  ListFilter,
  Radio,
  Waves,
  TrendingUp,
} from "lucide-react";
import type { Analysis } from "../domain/clusters";
import { weekly } from "../domain/metrics";
import { DAY, dateLabel, percent } from "../domain/model";
import { ClusterTable, Metric } from "./ui";
import { go } from "./navigation";

export function TrendChart({ data }: { data: Analysis }) {
  const [weeks, setWeeks] = useState(12);
  const points = weekly(data, weeks);
  if (points.length < 2)
    return (
      <section className="panel section-body">
        <h2>Recurrence trend</h2>
        <p>
          Insufficient data. A trend needs at least two complete weeks of
          reports.
        </p>
      </section>
    );
  const ceiling = Math.max(
    10,
    Math.ceil(Math.max(...points.map((p) => p.reports)) / 4 / 5) * 20,
  );
  const x = (i: number) => 36 + (i * 516) / (points.length - 1);
  const y = (value: number) => 160 - (value / ceiling) * 140;
  const series = (key: "reports" | "echoes") =>
    points.map((p, i) => (i ? "L" : "M") + x(i) + " " + y(p[key])).join(" ");
  return (
    <section className="panel trend-panel">
      <div className="section-head">
        <div>
          <div className="eyebrow">
            <Activity size={14} /> Temporal analysis
          </div>
          <h2>Recurrence trend</h2>
        </div>
        <select
          aria-label="Trend display period"
          value={weeks}
          onChange={(e) => setWeeks(Number(e.target.value))}
        >
          <option value={12}>12 weeks</option>
          <option value={6}>6 weeks</option>
        </select>
      </div>
      <div className="legend">
        <span>
          <i />
          Distinct reports
        </span>
        <span>
          <i className="teal-line" />
          Resolution echoes
        </span>
      </div>
      <svg
        className="trend-chart"
        viewBox="0 0 580 193"
        role="img"
        aria-label={
          "Weekly distinct reports and echoes for " +
          points.length +
          " weeks. Exact values in chart data."
        }
      >
        {[0, 1, 2, 3, 4].map((n) => (
          <g key={n}>
            <line
              x1="36"
              x2="554"
              y1={y((n * ceiling) / 4)}
              y2={y((n * ceiling) / 4)}
              stroke="#dcdedc"
              strokeDasharray="3 4"
            />
            <text x="23" y={y((n * ceiling) / 4) + 4} textAnchor="end">
              {(n * ceiling) / 4}
            </text>
          </g>
        ))}
        <path
          d={series("reports") + " L552 160 L36 160 Z"}
          fill="#504ca3"
          fillOpacity=".09"
        />
        <path d={series("reports")} className="report-line" />
        <path d={series("echoes")} className="echo-line" />
        {points.map((p, i) => (
          <g key={p.start}>
            <circle
              cx={x(i)}
              cy={y(p.reports)}
              r="3.1"
              fill="#fff"
              stroke="#50498b"
              strokeWidth="1.8"
            />
            <circle cx={x(i)} cy={y(p.echoes)} r="2.7" fill="#23796e" />
            {(i % 2 === 0 || i === points.length - 1) && (
              <text x={x(i)} y="185" textAnchor="middle">
                {dateLabel(p.start)}
              </text>
            )}
          </g>
        ))}
      </svg>
      <details className="chart-data">
        <summary>Chart data</summary>
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>Week of (UTC)</th>
                <th>Distinct reports</th>
                <th>Echoes</th>
              </tr>
            </thead>
            <tbody>
              {points.map((p) => (
                <tr key={p.start}>
                  <td>{dateLabel(p.start, true)}</td>
                  <td>{p.reports}</td>
                  <td>{p.echoes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
}
export function Briefing({ data }: { data: Analysis }) {
  const completeComparison = data.end - data.start + 1 >= 14 * DAY;
  const top = data.clusters[0];
  const emerging = data.clusters.filter((c) => c.trend.emerging);
  return (
    <>
      <div className="metrics panel">
        <Metric
          label="Grievances received"
          value={data.records.length}
          detail={data.duplicates.length + " duplicate candidates"}
          icon={ListFilter}
        />
        <Metric
          label="Recurring clusters"
          value={data.clusters.length}
          detail="Shared issue and locality"
          icon={Fingerprint}
        />
        <Metric
          label="Resolution echoes"
          value={data.echoes.length}
          detail={
            percent(data.echoes.length, data.unique.length) +
            " of distinct reports"
          }
          icon={Waves}
          tone="mint"
        />
        <Metric
          label="Emerging alerts"
          value={completeComparison ? emerging.length : "Insufficient data"}
          detail={
            completeComparison
              ? "Current 7-day window"
              : "Two complete weeks required"
          }
          icon={TrendingUp}
          tone="sand"
        />
      </div>
      <div className="brief-grid">
        <TrendChart data={data} />
        <section className="spotlight">
          <div className="spot-top">
            <span className="eyebrow">
              <Radio size={16} /> Priority signal
            </span>
            {top && <span className="score-tag">{top.score} / 100</span>}
          </div>
          {top ? (
            <>
              <div className="spot-body">
                <p className="spot-place">
                  <CircleDot size={14} />
                  {top.district} · {top.locality}
                </p>
                <h2>{top.issue.title}</h2>
                <p>
                  {top.echoes.length} post-resolution{" "}
                  {top.echoes.length === 1 ? "report" : "reports"} across{" "}
                  {top.rows.length} distinct grievances in this cluster.
                </p>
              </div>
              <button className="spot-button" onClick={() => go("dna", top.id)}>
                <Fingerprint size={16} /> Review evidence
              </button>
            </>
          ) : (
            <p>No recurring clusters in this selection.</p>
          )}
        </section>
      </div>
      <section className="panel">
        <div className="section-head">
          <div>
            <div className="eyebrow">
              <Fingerprint size={14} /> Grievance DNA
            </div>
            <h2>Priority clusters</h2>
          </div>
          <button className="secondary" onClick={() => go("dna")}>
            View all clusters
          </button>
        </div>
        <ClusterTable clusters={data.clusters.slice(0, 5)} />
      </section>
      <section className="panel">
        <div className="section-head">
          <div className="eyebrow">
            <CalendarDays size={14} /> Emerging this week
          </div>
        </div>
        {emerging.length ? (
          emerging.map((c) => (
            <button
              className="alert-row"
              key={c.id}
              onClick={() => go("dna", c.id)}
            >
              <strong>
                {c.issue.title} · {c.district}
              </strong>
              <span>
                {c.trend.recent} reports this week · {c.trend.previous} last
                week
              </span>
            </button>
          ))
        ) : (
          <p className="empty">
            {completeComparison
              ? "No cluster crossed the weekly alert threshold."
              : "Insufficient history for a two-week comparison."}
          </p>
        )}
      </section>
    </>
  );
}
