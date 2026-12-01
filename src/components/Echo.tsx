import { useState } from "react";
import { Clock3 } from "lucide-react";
import type { Analysis } from "../domain/clusters";
import { dateLabel } from "../domain/model";
import { go } from "./navigation";

const FLOW_STEPS = [
  { step: "1. Initial issue", detail: "Citizen files service complaint" },
  { step: "2. Closure", detail: "Ticket marked Resolved" },
  { step: "3. Recurrence", detail: "Similar failure returns after closure" },
  { step: "4. Echo signal", detail: "Linked strictly within window" },
  { step: "5. Officer review", detail: "Human verifies root cause" },
  { step: "6. Intervention", detail: "Preventive fix assigned" },
  { step: "7. Monitoring", detail: "7-day before/after echo check" },
] as const;

export function Echo({
  data,
  days,
  change,
}: {
  data: Analysis;
  days: number;
  change: (n: number) => void;
}) {
  const [limit, setLimit] = useState(12);
  const clusterByReportId = new Map<string, string>();
  for (const c of data.clusters) {
    for (const r of c.rows) clusterByReportId.set(r.id, c.id);
  }

  // Summarize closure-to-recurrence patterns by service and issue without officer blame
  const byIssue = new Map<
    string,
    {
      title: string;
      service: string;
      echoes: number;
      gaps: number[];
      reopened: number;
    }
  >();
  for (const c of data.clusters) {
    const cur = byIssue.get(c.issue.key) ?? {
      title: c.issue.title,
      service: c.issue.service,
      echoes: 0,
      gaps: [],
      reopened: 0,
    };
    cur.echoes += c.echoes.length;
    cur.reopened += c.reopened;
    for (const e of c.echoes) cur.gaps.push(e.days);
    byIssue.set(c.issue.key, cur);
  }
  const qualityRows = [...byIssue.values()]
    .filter((r) => r.echoes > 0 || r.reopened > 0)
    .sort((a, b) => b.echoes - a.echoes);

  const median = (nums: number[]) => {
    if (!nums.length) return "—";
    const sorted = [...nums].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    const val =
      sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
    return val.toFixed(1) + " d";
  };

  return (
    <>
      <section className="panel">
        <div className="section-head">
          <div>
            <h2>Closure-to-recurrence timeline</h2>
            <p className="section-sub">
              Detects grievances filed strictly after an earlier ticket closure
              in the same issue, subtype and zone
            </p>
          </div>
          <label className="inline-label">
            Window
            <select
              aria-label="Recurrence window"
              value={days}
              onChange={(e) => change(Number(e.target.value))}
            >
              {[7, 14, 21, 28].map((d) => (
                <option key={d} value={d}>
                  {d} days
                </option>
              ))}
            </select>
          </label>
        </div>

        <div
          className="workflow-steps"
          aria-label="Resolution Echo prevention sequence"
        >
          {FLOW_STEPS.map((s) => (
            <div className="workflow-step" key={s.step}>
              <strong>{s.step}</strong>
              <span>{s.detail}</span>
            </div>
          ))}
        </div>

        <div className="section-body">
          <p>
            {data.echoes.length} distinct later reports matched an earlier
            resolved case within {days} days. Duplicates and reopened records
            are excluded from echo counts and tracked separately. Temporal
            proximity highlights possible premature closure or persistent
            infrastructure faults—it does not establish causality without field
            inspection.
          </p>
        </div>

        {data.echoes.slice(0, limit).map((e) => (
          <article className="echo-row" key={e.later.id}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                flexWrap: "wrap",
                gap: "0.5rem",
              }}
            >
              <strong>
                {e.later.district} · {e.later.locality} ·{" "}
                {e.later.issue?.title}
              </strong>
              <button
                className="text-button"
                onClick={() =>
                  go("dna", clusterByReportId.get(e.later.id) ?? undefined)
                }
              >
                {clusterByReportId.get(e.later.id)
                  ? `Cluster ${clusterByReportId.get(e.later.id)} · `
                  : ""}
                Similarity {e.similarity.toFixed(2)} / 1.00
              </button>
            </div>
            <div className="echo-pair">
              <div className="echo-card">
                <small>Recorded closure</small>
                <strong>
                  <span className="mono">{e.prior.id}</span> · Closed{" "}
                  {dateLabel(e.prior.resolvedAt!)}
                </strong>
                <p>{e.prior.text}</p>
              </div>
              <span className="pill amber">
                <Clock3 size={13} aria-hidden />
                {e.days.toFixed(1)} days later
              </span>
              <div className="echo-card after">
                <small>Subsequent return</small>
                <strong>
                  <span className="mono">{e.later.id}</span> · Filed{" "}
                  {dateLabel(e.later.time)}
                </strong>
                <p>{e.later.text}</p>
              </div>
            </div>
            <small>
              Why linked: {e.reasons.join(" · ")}
            </small>
          </article>
        ))}

        {!data.echoes.length && (
          <p className="empty">
            No post-resolution pairs meet this recurrence window.
          </p>
        )}
        {data.echoes.length > limit && (
          <div className="section-body">
            <button onClick={() => setLimit(limit + 12)}>
              Load more pairs
            </button>
          </div>
        )}
      </section>

      <section className="panel">
        <div className="section-head">
          <div>
            <h2>Resolution quality signals by service issue</h2>
            <p className="section-sub">
              Systemic return indicators to guide process verification, not
              individual officer performance grading
            </p>
          </div>
        </div>
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>Issue category</th>
                <th>Service</th>
                <th>Post-closure echoes</th>
                <th>Median return gap</th>
                <th>Reopened tickets</th>
              </tr>
            </thead>
            <tbody>
              {qualityRows.map((row) => (
                <tr key={row.title}>
                  <th>{row.title}</th>
                  <td>{row.service}</td>
                  <td>{row.echoes}</td>
                  <td>{median(row.gaps)}</td>
                  <td>{row.reopened}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="section-body">
          <small>
            {data.duplicates.length} duplicate candidates were excluded from
            recurrence counts.{" "}
            {data.unique.filter((r) => r.status === "Reopened").length} reopened
            records retain their case status as separate evidence.
          </small>
        </div>
      </section>
    </>
  );
}
