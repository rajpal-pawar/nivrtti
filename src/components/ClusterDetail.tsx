import { useState } from "react";
import { BookOpenCheck, MessageSquareText } from "lucide-react";
import type { Cluster } from "../domain/clusters";
import { dateLabel } from "../domain/model";
import {
  ASSISTANT_FOCUSES,
  ASSISTANT_FOCUS_LABELS,
  analysisEnvelope,
  evidence,
  fallback,
  type AssistantFocus,
  type Envelope,
} from "../domain/reasoning";
import { go } from "./navigation";

const CONTEXT_ACTIONS: readonly AssistantFocus[] = ASSISTANT_FOCUSES.filter(
  (f) => f !== "overview",
);

export function ClusterDetail({
  cluster: c,
  modelEligible,
  review,
}: {
  cluster: Cluster;
  modelEligible: boolean;
  review: (assessment: Envelope) => void;
}) {
  const [result, setResult] = useState<Envelope | null>(null);
  const [activeFocus, setActiveFocus] = useState<AssistantFocus>("overview");
  const [busy, setBusy] = useState(false);
  const [limit, setLimit] = useState(10);

  const output = result?.output ?? fallback(c);
  const evidenceRows = evidence(c);
  const echoByLaterId = new Map(c.echoes.map((e) => [e.later.id, e]));

  async function consult(focus: AssistantFocus = activeFocus) {
    setActiveFocus(focus);
    setBusy(true);
    try {
      const res = await fetch("/api/analysis", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clusterId: c.id, focus }),
        signal: AbortSignal.timeout(12_000),
      });
      if (!res.ok) throw new Error();
      setResult(analysisEnvelope.parse(await res.json()));
    } catch {
      setResult({
        source: "Rule-based",
        reason: "The analysis endpoint could not complete this request.",
        model: "taxonomy-v2",
        cached: false,
        focus,
        output: fallback(c),
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button className="text-button" onClick={() => go("dna")}>
        ← All clusters
      </button>

      <section className="panel">
        <div className="section-head">
          <div>
            <h2>
              {c.issue.title} · <span className="mono">{c.id}</span>
            </h2>
            <p className="section-sub">
              {c.district} · {c.locality} · {c.issue.service} · Subtype:{" "}
              {c.dnaSummary.subtypeLabel}
            </p>
          </div>
          <span
            className={
              "pill " +
              (c.causalConfidence === "Moderate"
                ? "indigo"
                : c.causalConfidence === "Circumstantial"
                  ? "amber"
                  : "neutral")
            }
          >
            Causal confidence: {c.causalConfidence}
          </span>
        </div>

        <div className="section-body">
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
              <b>{c.score} / 100</b>triage priority
            </span>
            <span>
              <b>{c.dnaSummary.avgSimilarity.toFixed(2)}</b>mean similarity
            </span>
          </div>

          <div className="panel-muted stack">
            <div>
              <h3>Grievance DNA signature</h3>
              <small>{c.causalNote}</small>
            </div>
            <div className="chip-row">
              <span className="pill neutral">
                Languages: {c.dnaSummary.languages.join(", ")}
              </span>
              <span className="pill neutral">
                Evidence quality: {c.dnaSummary.completeEvidenceCount} complete,{" "}
                {c.dnaSummary.ambiguousOrShortCount} short/ambiguous
              </span>
              {c.dnaSummary.concepts.map((concept) => (
                <span key={concept} className="pill indigo mono">
                  {concept}
                </span>
              ))}
            </div>
            <details>
              <summary>Priority triage weight breakdown</summary>
              <small>
                Volume {c.weights.volume}/30 · Post-closure echoes{" "}
                {c.weights.recurrence}/35 · Reopenings {c.weights.reopening}/15
                · Weekly alert {c.weights.trend}/20. Triage priority ranks
                operational urgency separately from causal confidence.
              </small>
            </details>
          </div>
        </div>
      </section>

      <section className="panel">
        <div className="section-head">
          <div>
            <h2>Officer assistant &amp; hypothesis review</h2>
            <p className="section-sub">
              Contextual assessment bounded to redacted synthetic cluster
              evidence
            </p>
          </div>
          <span
            className={
              "pill " +
              (result?.source === "Groq" || result?.source === "Gemini"
                ? "success"
                : "neutral")
            }
          >
            {result ? `${result.source} · ${result.model}` : "Rule-based · taxonomy-v2"}
          </span>
        </div>

        <div className="section-body stack">
          {modelEligible && (
            <div>
              <small style={{ marginBottom: "0.45rem" }}>
                Ask about this cluster:
              </small>
              <div className="chip-row">
                {CONTEXT_ACTIONS.map((focus) => (
                  <button
                    key={focus}
                    type="button"
                    disabled={busy}
                    className={
                      "chip-btn" + (activeFocus === focus ? " active" : "")
                    }
                    onClick={() => void consult(focus)}
                  >
                    {ASSISTANT_FOCUS_LABELS[focus]}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="sub-block">
            <h3>Working hypothesis (requires human verification)</h3>
            <p className="lead">{output.hypothesis}</p>
            <p style={{ marginTop: "0.5rem" }}>
              {output.evidenceExplanation}
            </p>
            <div className="evidence-chips" aria-label="Cited evidence IDs">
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
          </div>

          <div className="two-cols">
            <div className="sub-block">
              <h3>Recommended field verification</h3>
              <ul>
                {output.verification.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
            <div className="sub-block">
              <h3>Proposed preventive intervention</h3>
              <ul>
                {output.interventions.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
              <small style={{ marginTop: "0.5rem" }}>
                Suggested responsible role:{" "}
                <strong>{output.responsibleRole}</strong>
              </small>
            </div>
          </div>

          <div className="two-cols">
            <div className="sub-block">
              <h3>Alternative explanations &amp; missing evidence</h3>
              <ul>
                {output.alternatives.map((item) => (
                  <li key={item}>{item}</li>
                ))}
                {output.missingEvidence.map((item) => (
                  <li key={item}>Missing: {item}</li>
                ))}
              </ul>
            </div>
            <div className="sub-block">
              <h3>Success indicators &amp; follow-up</h3>
              <ul>
                {output.indicators.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
              <small style={{ marginTop: "0.5rem" }}>
                Follow-up: {output.followUp}
              </small>
              <small style={{ marginTop: "0.35rem" }}>
                Limitation: {output.limitations}
              </small>
            </div>
          </div>

          <p role="status" className="muted">
            {result
              ? `${result.model} · ${result.reason}${result.cached ? " · Cached" : ""}${result.requestId ? ` · ${result.requestId}` : ""}${typeof result.latencyMs === "number" ? ` · ${result.latencyMs}ms` : ""}`
              : modelEligible
                ? "Showing deterministic rule-based assessment. Use Consult assistant or select a question above for live model reasoning."
                : "Local rule-based assessment for this imported dataset or custom recurrence window."}
          </p>

          <div className="actions">
            {modelEligible && (
              <button
                disabled={busy}
                className="secondary"
                onClick={() => void consult("overview")}
              >
                <MessageSquareText size={15} aria-hidden />
                {busy ? "Reviewing evidence…" : "Consult assistant"}
              </button>
            )}
            <button
              className="primary"
              onClick={() =>
                review(
                  result ?? {
                    source: "Rule-based",
                    model: "taxonomy-v2",
                    cached: false,
                    reason: "Local evidence review.",
                    output,
                  },
                )
              }
            >
              <BookOpenCheck size={15} aria-hidden />
              Record officer review
            </button>
          </div>
        </div>
      </section>

      <section className="panel">
        <div className="section-head">
          <div>
            <h2>Supporting evidence</h2>
            <p className="section-sub">
              Observed citizen records bounding all assistant claims
            </p>
          </div>
          <span className="pill neutral">
            {evidenceRows.length} cited · {c.rows.length} total in cluster
          </span>
        </div>
        <div className="section-body evidence-list">
          {evidenceRows.map((r) => {
            const echoLink = echoByLaterId.get(r.id);
            return (
              <article key={r.id} id={"report-" + r.id} tabIndex={-1}>
                <strong>
                  <span className="mono">{r.id}</span> ·{" "}
                  {dateLabel(r.time, true)}
                </strong>
                <p>{r.text}</p>
                <small>
                  {r.status} · {r.language} · Quality: {r.dna.evidenceQuality}
                  {r.resolvedAt &&
                    ` · Previous closure ${dateLabel(r.resolvedAt, true)}`}
                </small>
                {echoLink && (
                  <small style={{ color: "var(--accent)", marginTop: "0.25rem" }}>
                    Echo link: {echoLink.reasons.join(" · ")}
                  </small>
                )}
              </article>
            );
          })}
        </div>
        <details className="section-body" style={{ paddingTop: 0 }}>
          <summary>View all {c.rows.length} cluster reports</summary>
          <div className="stack" style={{ marginTop: "0.65rem" }}>
            {c.rows.slice(0, limit).map((r) => (
              <p key={r.id}>
                <b className="mono">{r.id}</b> · {dateLabel(r.time)} ·{" "}
                {r.status} · {r.text}
              </p>
            ))}
          </div>
          {limit < c.rows.length && (
            <button
              style={{ marginTop: "0.65rem" }}
              onClick={() => setLimit(limit + 10)}
            >
              Show more reports
            </button>
          )}
        </details>
      </section>
    </>
  );
}
