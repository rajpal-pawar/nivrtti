import { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { holdout } from "../data/evaluation";
import type { Analysis } from "../domain/clusters";
import { monitor, reviewMetrics, type Review } from "../domain/ledger";
import { evaluateDetailed } from "../domain/metrics";
import { percent } from "../domain/model";
import { Metric } from "./ui";

type AuditRecord = {
  requestId: string;
  at: string;
  clusterId: string;
  focus: string;
  provider: string;
  model: string;
  promptVersion: string;
  schemaVersion: string;
  usedFallback: boolean;
  cached: boolean;
  validationOutcome: string;
  durationMs: number;
  evidenceIds: string[];
  reason: string;
};

type AuditResponse = {
  ai: {
    provider: string;
    model: string;
    reasoningConfigured: boolean;
    sttProvider: string;
    sttModel: string;
    sttConfigured: boolean;
  };
  entries: AuditRecord[];
};

export function Trust({
  data,
  reviews,
  reset,
  local,
}: {
  data: Analysis;
  reviews: Review[];
  reset: () => void;
  local: boolean;
}) {
  const [confirm, setConfirm] = useState(false);
  const [message, setMessage] = useState("");
  const [audit, setAudit] = useState<AuditResponse | null>(null);

  async function refreshAudit() {
    try {
      const res = await fetch("/api/audit", { cache: "no-store" });
      if (res.ok) setAudit((await res.json()) as AuditResponse);
    } catch {
      // Optional server audit log stays non-blocking in offline tests
    }
  }

  useEffect(() => {
    let cancelled = false;
    fetch("/api/audit", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: AuditResponse | null) => {
        if (!cancelled && data) setAudit(data);
      })
      .catch(() => {
        // Optional server audit log stays non-blocking in offline tests
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const metric = reviewMetrics(reviews);
  const evalResult = evaluateDetailed(holdout);
  const alerts = data.clusters.flatMap((c) =>
    c.trend.latency === null ? [] : [c.trend.latency],
  );
  const impactRows = reviews
    .filter((r) => r.decision !== "Rejected" && r.stage !== "Proposed")
    .flatMap((r) => {
      const c = data.clusters.find((x) => x.id === r.clusterId);
      if (!c) return [];
      return [
        {
          review: r,
          cluster: c,
          window: monitor(c, r.effective, data.start, data.end),
        },
      ];
    });

  return (
    <>
      <div className="metrics panel">
        <Metric
          label="Classification F1"
          value={evalResult.macroF1?.toFixed(2) ?? "—"}
          detail={`Macro F1 · ${evalResult.correct}/${evalResult.total} held-out fixtures`}
        />
        <Metric
          label="Review acceptance"
          value={percent(metric.accepted, metric.reviewed)}
          detail={`${metric.accepted} accepted / ${metric.reviewed} reviewed`}
        />
        <Metric
          label="Action closure"
          value={percent(metric.closed, metric.actionable)}
          detail={`${metric.closed} closed / ${metric.actionable} actionable`}
        />
        <Metric
          label="Detection latency"
          value={
            alerts.length
              ? `${(alerts.reduce((a, b) => a + b, 0) / alerts.length).toFixed(1)} d`
              : "Insufficient data"
          }
          detail={`Mean across ${alerts.length} emerging alerts`}
        />
      </div>

      <section className="panel">
        <div className="section-head">
          <div>
            <h2>Before / after intervention observations</h2>
            <p className="section-sub">
              Compares equal 7-day windows around each started or closed
              intervention
            </p>
          </div>
        </div>
        {impactRows.length ? (
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th>Cluster</th>
                  <th>Effective date</th>
                  <th>Status</th>
                  <th>7d before echoes</th>
                  <th>7d after echoes</th>
                </tr>
              </thead>
              <tbody>
                {impactRows.map(({ review, cluster, window }) => (
                  <tr key={review.clusterId}>
                    <td>
                      <strong>
                        {cluster.issue.title} · {cluster.district}
                      </strong>
                      <small>{cluster.locality}</small>
                    </td>
                    <td>{review.effective}</td>
                    <td>{review.stage}</td>
                    <td>{window ? window.before : "Insufficient data"}</td>
                    <td>{window ? window.after : "Insufficient data"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="empty">
            No started or closed interventions yet. Set an intervention to In
            progress or Closed in Prevention ledger (for the synthetic dataset,
            18 November 2026 leaves 7 observed days on both sides).
          </p>
        )}
        <div className="section-body">
          <small>
            Synthetic before/after reductions illustrate monitoring mechanics and
            do not constitute evidence of causal real-world government impact.
          </small>
        </div>
      </section>

      <section className="panel">
        <div className="section-head">
          <div>
            <h2>Held-out multilingual evaluation breakdown</h2>
            <p className="section-sub">
              Separately authored Hindi, English, Hinglish, ambiguous and
              unmapped test cases ({holdout.length} examples)
            </p>
          </div>
          <span className="pill neutral">
            Precision {evalResult.macroPrecision?.toFixed(2) ?? "—"} · Recall{" "}
            {evalResult.macroRecall?.toFixed(2) ?? "—"}
          </span>
        </div>
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>Service category</th>
                <th>Support</th>
                <th>TP</th>
                <th>FP</th>
                <th>FN</th>
                <th>Precision</th>
                <th>Recall</th>
                <th>F1</th>
              </tr>
            </thead>
            <tbody>
              {evalResult.perClass.map((row) => (
                <tr key={row.label}>
                  <th>{row.label}</th>
                  <td>{row.support}</td>
                  <td>{row.tp}</td>
                  <td>{row.fp}</td>
                  <td>{row.fn}</td>
                  <td>{row.precision.toFixed(2)}</td>
                  <td>{row.recall.toFixed(2)}</td>
                  <td>{row.f1.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="panel section-body">
        <h2>Success measure definitions</h2>
        <dl className="definitions">
          <dt>
            Repeat complaint rate ·{" "}
            {percent(data.echoes.length, data.unique.length)}
          </dt>
          <dd>
            {data.echoes.length} distinct later reports matching an earlier
            resolved case within the recurrence window divided by{" "}
            {data.unique.length} distinct reports after duplicate removal.
            Reopened cases are counted separately.
          </dd>
          <dt>Emerging-issue detection</dt>
          <dd>
            Requires two complete adjacent 7-day intervals, ≥4 reports in the
            recent week, ≥2× the prior week, and +3 net increase. Latency runs
            from the first report in the recent burst to the report crossing
            both gates without look-ahead.
          </dd>
          <dt>Officer decisions</dt>
          <dd>
            Review acceptance divides accepted reviews by all reviewed clusters.
            Action closure divides closed interventions by accepted or revised
            interventions.
          </dd>
        </dl>
      </section>

      <section className="panel">
        <div className="section-head">
          <div>
            <h2>Model &amp; privacy audit trail</h2>
            <p className="section-sub">
              Privacy-safe server invocation metadata (zero raw citizen text or
              credentials logged)
            </p>
          </div>
          <button className="secondary" onClick={() => void refreshAudit()}>
            <RefreshCw size={14} aria-hidden /> Refresh audit
          </button>
        </div>
        {audit && (
          <div className="section-body" style={{ paddingBottom: "0.4rem" }}>
            <div className="chip-row">
              <span
                className={
                  "pill " + (audit.ai.reasoningConfigured ? "success" : "neutral")
                }
              >
                Reasoning: {audit.ai.provider} ({audit.ai.model}) ·{" "}
                {audit.ai.reasoningConfigured
                  ? "Credentials configured"
                  : "Rule-based fallback active"}
              </span>
              <span
                className={
                  "pill " + (audit.ai.sttConfigured ? "success" : "neutral")
                }
              >
                Consented STT: {audit.ai.sttProvider} ({audit.ai.sttModel}) ·{" "}
                {audit.ai.sttConfigured
                  ? "Configured"
                  : "Unconfigured"}
              </span>
            </div>
          </div>
        )}
        {audit && audit.entries.length > 0 ? (
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th>Request ID</th>
                  <th>Cluster &amp; focus</th>
                  <th>Provider &amp; model</th>
                  <th>Outcome</th>
                  <th>Cited IDs</th>
                  <th>Latency</th>
                </tr>
              </thead>
              <tbody>
                {audit.entries.map((entry) => (
                  <tr key={entry.requestId}>
                    <td className="mono">{entry.requestId}</td>
                    <td>
                      <span className="mono">{entry.clusterId}</span>
                      <small>
                        {entry.focus} · {entry.promptVersion}/
                        {entry.schemaVersion}
                      </small>
                    </td>
                    <td>
                      {entry.provider}
                      <small>{entry.model}</small>
                    </td>
                    <td>
                      <span
                        className={
                          "pill " +
                          (entry.usedFallback ? "amber" : "success")
                        }
                      >
                        {entry.validationOutcome}
                        {entry.cached ? " (cached)" : ""}
                      </span>
                    </td>
                    <td className="mono">{entry.evidenceIds.join(", ")}</td>
                    <td>{entry.durationMs} ms</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="empty">
            No server assistant requests recorded in this server process yet.
            Consult the assistant on any cluster in Grievance DNA to inspect
            live audit provenance.
          </p>
        )}
      </section>

      <section className="panel section-body stack">
        <h2>Responsible AI &amp; privacy boundaries</h2>
        <p>
          Only synthetic cluster identifiers reach the reasoning endpoint.
          Imported CSV records and consented demo voice transcripts remain in
          browser tab memory and never trigger external LLM calls.
        </p>
        <p>
          Automated pattern redaction strips common phone numbers, emails, ID
          numbers and URLs, but cannot guarantee complete de-identification of
          arbitrary names or addresses. Every hypothesis remains subject to
          human officer verification, and Nivrtti prohibits automated adverse
          action against complainants or department officers.
        </p>
        <div className="actions">
          {confirm ? (
            <>
              <span>
                Clear {local ? "synthetic" : "imported"} review decisions for
                this dataset?
              </span>
              <button
                className="secondary"
                onClick={() => {
                  reset();
                  setConfirm(false);
                  setMessage("Review decisions cleared.");
                }}
              >
                Confirm clear
              </button>
              <button onClick={() => setConfirm(false)}>Cancel</button>
            </>
          ) : (
            <button className="secondary" onClick={() => setConfirm(true)}>
              Clear review decisions
            </button>
          )}
          <span role="status">{message}</span>
        </div>
      </section>
    </>
  );
}
