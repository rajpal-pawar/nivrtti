import { useState } from "react";
import {
  BookOpenCheck,
  ClipboardList,
  Fingerprint,
  MessageSquareText,
} from "lucide-react";
import type { Cluster } from "../domain/clusters";
import { dateLabel } from "../domain/model";
import {
  analysisEnvelope,
  evidence,
  fallback,
  type Envelope,
} from "../domain/reasoning";
import { go } from "./navigation";

export function ClusterDetail({
  cluster: c,
  modelEligible,
  review,
}: {
  cluster: Cluster;
  modelEligible: boolean;
  review: (assessment: Envelope) => void;
}) {
  const [result, setResult] = useState<Envelope | null>(null),
    [busy, setBusy] = useState(false);
  const output = result?.output ?? fallback(c);
  const [limit, setLimit] = useState(10);
  async function consult() {
    setBusy(true);
    try {
      const res = await fetch("/api/analysis", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clusterId: c.id }),
        signal: AbortSignal.timeout(11500),
      });
      if (!res.ok) throw new Error();
      setResult(analysisEnvelope.parse(await res.json()));
    } catch {
      setResult({
        source: "Rule-based",
        reason: "The analysis endpoint could not complete this request.",
        model: "taxonomy-v1",
        cached: false,
        output: fallback(c),
      });
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <button className="text-button" onClick={() => go("dna")}>
        All clusters
      </button>
      <section className="panel detail-head">
        <div className="eyebrow">
          <Fingerprint size={15} /> Grievance DNA · {c.id}
        </div>
        <h2>{c.issue.title}</h2>
        <p>
          {c.district} · {c.locality} · {c.issue.service}
        </p>
        <div className="facts">
          <span>
            <b>{c.rows.length}</b>distinct reports
          </span>
          <span>
            <b>{c.echoes.length}</b>resolution echoes
          </span>
          <span>
            <b>{c.reopened}</b>reopened
          </span>
          <span>
            <b>{c.score} / 100</b>priority
          </span>
        </div>
        <details>
          <summary>How priority is calculated</summary>
          <p>
            Volume {c.weights.volume}/30 · Echoes {c.weights.recurrence}/35 ·
            Reopenings {c.weights.reopening}/15 · Weekly alert {c.weights.trend}
            /20. These are triage weights for officer review.
          </p>
        </details>
      </section>
      <section className="panel">
        <div className="section-head">
          <div>
            <div className="eyebrow">
              <MessageSquareText size={15} /> Officer assistant
            </div>
            <h2>Evidence review</h2>
          </div>
          <span className="pill neutral">{result?.source ?? "Rule-based"}</span>
        </div>
        <div className="section-body">
          <p className="lead">{output.hypothesis}</p>
          <div className="evidence-chips">
            {output.supportingIds.map((id) => (
              <a
                href={"#report-" + id}
                key={id}
                onClick={(e) => {
                  e.preventDefault();
                  document.getElementById("report-" + id)?.focus();
                }}
              >
                {id}
              </a>
            ))}
          </div>
          <div className="two-cols">
            <div>
              <h3>Verify in the field</h3>
              {output.verification.map((t) => (
                <p key={t}>{t}</p>
              ))}
            </div>
            <div>
              <h3>Preventive intervention</h3>
              {output.interventions.map((t) => (
                <p key={t}>{t}</p>
              ))}
            </div>
          </div>
          <details>
            <summary>Alternatives, uncertainty and success indicators</summary>
            <p>{output.alternatives.join(" ")}</p>
            <p>{output.limitations}</p>
            <p>{output.indicators.join(" ")}</p>
          </details>
          <p role="status" className="muted">
            {result
              ? result.model +
                " · " +
                result.reason +
                (result.cached ? " · Cached" : "")
              : modelEligible
                ? "Rule-based review. Request a model-assisted assessment of this evidence."
                : "Local rule-based assessment for this dataset and recurrence window."}
          </p>
          <div className="actions">
            {modelEligible && (
              <button disabled={busy} className="secondary" onClick={consult}>
                <MessageSquareText size={16} />
                {busy ? "Reviewing evidence…" : "Consult assistant"}
              </button>
            )}
            <button
              className="primary"
              onClick={() =>
                review(
                  result ?? {
                    source: "Rule-based",
                    model: "taxonomy-v1",
                    cached: false,
                    reason: "Local evidence review.",
                    output,
                  },
                )
              }
            >
              <BookOpenCheck size={16} />
              Record officer review
            </button>
          </div>
        </div>
      </section>
      <section className="panel">
        <div className="section-head">
          <div>
            <div className="eyebrow">
              <ClipboardList size={14} /> Source records
            </div>
            <h2>Supporting evidence</h2>
          </div>
        </div>
        <div className="section-body evidence-list">
          {evidence(c).map((r) => (
            <article key={r.id} id={"report-" + r.id} tabIndex={-1}>
              <strong>
                {r.id} · {dateLabel(r.time, true)}
              </strong>
              <p>{r.text}</p>
              <small>
                {r.status} · {r.language}
                {r.resolvedAt &&
                  " · Previous closure " + dateLabel(r.resolvedAt, true)}
              </small>
            </article>
          ))}
        </div>
        <details className="section-body">
          <summary>View all {c.rows.length} cluster reports</summary>
          {c.rows.slice(0, limit).map((r) => (
            <p key={r.id}>
              <b>{r.id}</b> · {dateLabel(r.time)} · {r.text}
            </p>
          ))}
          {limit < c.rows.length && (
            <button onClick={() => setLimit(limit + 10)}>
              Show more reports
            </button>
          )}
        </details>
      </section>
    </>
  );
}
