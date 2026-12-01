import { useState } from "react";
import { BadgeCheck, Clock3, Fingerprint, ListChecks } from "lucide-react";
import { evaluate } from "../domain/metrics";
import { holdout } from "../data/evaluation";
import type { Analysis } from "../domain/clusters";
import { percent } from "../domain/model";
import { reviewMetrics, type Review } from "../domain/ledger";
import { Metric } from "./ui";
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
  const [confirm, setConfirm] = useState(false),
    [message, setMessage] = useState("");
  const metric = reviewMetrics(reviews),
    f1 = evaluate(holdout);
  const alerts = data.clusters.flatMap((c) =>
    c.trend.latency === null ? [] : [c.trend.latency],
  );
  return (
    <>
      <div className="metrics panel">
        <Metric
          label="Classification F1"
          value={f1?.toFixed(2) ?? "—"}
          detail={"Macro F1 · " + holdout.length + " held-out fixtures"}
          icon={Fingerprint}
        />
        <Metric
          label="Review acceptance"
          value={percent(metric.accepted, metric.reviewed)}
          detail={
            metric.accepted + " accepted / " + metric.reviewed + " reviewed"
          }
          icon={BadgeCheck}
        />
        <Metric
          label="Action closure"
          value={percent(metric.closed, metric.actionable)}
          detail={
            metric.closed + " closed / " + metric.actionable + " actionable"
          }
          icon={ListChecks}
        />
        <Metric
          label="Detection latency"
          value={
            alerts.length
              ? (alerts.reduce((a, b) => a + b, 0) / alerts.length).toFixed(1) +
                " d"
              : "Insufficient data"
          }
          detail={"Mean across " + alerts.length + " emerging alerts"}
          icon={Clock3}
        />
      </div>
      <section className="panel section-body">
        <h2>How to read these measures</h2>
        <dl className="definitions">
          <dt>
            Repeat complaint rate ·{" "}
            {percent(data.echoes.length, data.unique.length)}
          </dt>
          <dd>
            {data.echoes.length} distinct later reports with a qualifying
            closure divided by {data.unique.length} reports after duplicate
            removal. Reopened cases have a separate signal.
          </dd>
          <dt>Held-out classification</dt>
          <dd>
            The same independent synthetic evaluation set is used in every view,
            including during CSV import. Macro F1 gives each of the five
            services and the unmapped class equal weight. Small authored
            examples limit generalisation.
          </dd>
          <dt>Emerging-issue detection</dt>
          <dd>
            A cluster needs at least four reports in seven days, twice the
            preceding week’s count and at least three additional reports.
            Latency runs from the first recent report to the threshold-crossing
            report. Both windows require observed coverage.
          </dd>
          <dt>Officer decisions</dt>
          <dd>
            Acceptance counts accepted reviews among all current reviews.
            Closure counts closed interventions among accepted or revised
            reviews. These measures describe this browser’s register.
          </dd>
        </dl>
      </section>
      <section className="panel section-body">
        <h2>Privacy and model audit</h2>
        <p>
          Every assistant result identifies its source, model, cache status and
          cited records. Only a fixed synthetic cluster ID can reach the server.
          You can inspect the selected evidence in Grievance DNA.
        </p>
        <p>
          Import processing runs locally. Pattern redaction covers common
          numbers, IDs, links and emails. It cannot guarantee anonymity or
          detect every name and address. The pilot uses zone-level locations and
          has no audio capture.
        </p>
        <p>
          Lexical similarity and a bilingual taxonomy support officer review.
          Separate faults can look alike, especially across a broad zone. Field
          verification is required. All interventions require a human decision.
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
