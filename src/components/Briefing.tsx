import { useState } from "react";
import { ArrowRight } from "lucide-react";
import type { Analysis } from "../domain/clusters";
import { weekly } from "../domain/metrics";
import { DAY, dateLabel, percent } from "../domain/model";
import { ClusterTable, Metric } from "./ui";
import { go } from "./navigation";

export function TrendChart({ data }: { data: Analysis }) {
  const [weeks, setWeeks] = useState(12);
  const points = weekly(data, weeks);
  if (points.length < 2) {
    return (
      <section className="panel section-body">
        <h2>Recurrence trend</h2>
        <p>
          Insufficient data. A trend needs at least two complete weeks of
          reports.
        </p>
      </section>
    );
  }
  const ceiling = Math.max(
    10,
    Math.ceil(Math.max(...points.map((p) => p.reports)) / 4 / 5) * 20,
  );
  const x = (i: number) => 38 + (i * 510) / (points.length - 1);
  const y = (value: number) => 160 - (value / ceiling) * 140;
  const series = (key: "reports" | "echoes") =>
    points.map((p, i) => (i ? "L" : "M") + x(i) + " " + y(p[key])).join(" ");

  return (
    <section className="panel trend-panel">
      <div className="section-head">
        <div>
          <h2>Weekly grievances and resolution echoes</h2>
          <p className="section-sub">
            Deduplicated complaints compared with post-closure returns
          </p>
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
        viewBox="0 0 580 192"
        role="img"
        aria-label={`Weekly distinct reports and echoes for ${points.length} weeks. Exact values follow in Chart data.`}
      >
        {[0, 1, 2, 3, 4].map((n) => (
          <g key={n}>
            <line
              x1="38"
              x2="548"
              y1={y((n * ceiling) / 4)}
              y2={y((n * ceiling) / 4)}
              stroke="#dde0d7"
              strokeDasharray="3 4"
            />
            <text x="28" y={y((n * ceiling) / 4) + 4} textAnchor="end">
              {(n * ceiling) / 4}
            </text>
          </g>
        ))}
        <path
          d={series("reports") + " L548 160 L38 160 Z"}
          fill="#2d3466"
          fillOpacity=".07"
        />
        <path d={series("reports")} className="report-line" />
        <path d={series("echoes")} className="echo-line" />
        {points.map((p, i) => (
          <g key={p.start}>
            <circle
              cx={x(i)}
              cy={y(p.reports)}
              r="3"
              fill="#ffffff"
              stroke="#2d3466"
              strokeWidth="1.75"
            />
            <circle cx={x(i)} cy={y(p.echoes)} r="2.6" fill="#1b5e46" />
            {(i % 2 === 0 || i === points.length - 1) && (
              <text x={x(i)} y="183" textAnchor="middle">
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
          detail={`${data.duplicates.length} duplicate candidates excluded`}
        />
        <Metric
          label="Recurring clusters"
          value={data.clusters.length}
          detail="Grouped by issue, subtype and zone"
        />
        <Metric
          label="Resolution echoes"
          value={data.echoes.length}
          detail={`${percent(data.echoes.length, data.unique.length)} of distinct reports`}
        />
        <Metric
          label="Emerging alerts"
          value={completeComparison ? emerging.length : "Insufficient data"}
          detail={
            completeComparison
              ? "Complete 7-day baseline comparison"
              : "Requires two complete observed weeks"
          }
        />
      </div>

      <div className="brief-grid">
        <TrendChart data={data} />
        <section className="spotlight">
          <div className="spot-top">
            <span className="spot-kicker">Highest-priority signal</span>
            {top && <span className="pill amber">{top.score} / 100</span>}
          </div>
          {top ? (
            <>
              <div>
                <small>
                  {top.district} · {top.locality} · {top.issue.service}
                </small>
                <h2 className="spot-title">{top.issue.title}</h2>
                <p>
                  {top.echoes.length} post-closure{" "}
                  {top.echoes.length === 1 ? "return" : "returns"} across{" "}
                  {top.rows.length} distinct grievances.{" "}
                  {top.trend.emerging
                    ? `Current week (${top.trend.recent}) crossed the alert threshold vs ${top.trend.previous} prior week.`
                    : `Subtype: ${top.dnaSummary.subtypeLabel}.`}
                </p>
                <div className="spot-facts">
                  <div>
                    <small>Causal confidence</small>
                    <strong>{top.causalConfidence}</strong>
                  </div>
                  <div>
                    <small>Responsible unit</small>
                    <strong>{top.issue.responsibleRole}</strong>
                  </div>
                </div>
              </div>
              <div className="actions">
                <button
                  className="primary"
                  onClick={() => go("dna", top.id)}
                >
                  Review evidence <ArrowRight size={15} aria-hidden />
                </button>
                <button
                  className="secondary"
                  onClick={() => go("echo")}
                >
                  Inspect echoes
                </button>
              </div>
            </>
          ) : (
            <p className="empty">No recurring clusters in this selection.</p>
          )}
        </section>
      </div>

      <section className="panel">
        <div className="section-head">
          <div>
            <h2>Priority clusters requiring review</h2>
            <p className="section-sub">
              Ranked by volume, post-closure echoes, reopenings and weekly spike
            </p>
          </div>
          <button className="secondary" onClick={() => go("dna")}>
            View all {data.clusters.length} clusters
          </button>
        </div>
        <ClusterTable clusters={data.clusters.slice(0, 5)} />
      </section>

      <section className="panel">
        <div className="section-head">
          <div>
            <h2>Emerging weekly alerts</h2>
            <p className="section-sub">
              Recent 7 days vs preceding complete 7-day baseline (≥4 reports,
              ≥2× prior, +3 net increase)
            </p>
          </div>
        </div>
        {emerging.length ? (
          emerging.map((c) => (
            <button
              className="alert-row"
              key={c.id}
              onClick={() => go("dna", c.id)}
            >
              <div>
                <strong>
                  {c.issue.title} · {c.district} · {c.locality}
                </strong>
                <small>
                  Detection latency:{" "}
                  {c.trend.latency !== null
                    ? `${c.trend.latency.toFixed(1)} days`
                    : "—"}
                </small>
              </div>
              <span>
                {c.trend.recent} reports this week vs {c.trend.previous} prior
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
