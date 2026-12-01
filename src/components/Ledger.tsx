import { useState } from "react";
import { BookOpenCheck } from "lucide-react";
import type { Analysis, Cluster } from "../domain/clusters";
import { DAY, iso } from "../domain/model";
import {
  decisions,
  monitor,
  plans,
  reasons,
  reviewSchema,
  stages,
  type Review,
} from "../domain/ledger";
import { fallback, type Envelope } from "../domain/reasoning";
import { go } from "./navigation";
function Editor({
  c,
  prior,
  data,
  save,
  assessment,
}: {
  c: Cluster;
  prior?: Review;
  data: Analysis;
  save: (r: Review) => void;
  assessment?: Envelope;
}) {
  const [decision, setDecision] = useState<string>(
      prior?.decision ?? "Accepted",
    ),
    [stage, setStage] = useState<string>(prior?.stage ?? "Proposed"),
    [reason, setReason] = useState<string>(prior?.reason ?? reasons[0]),
    [plan, setPlan] = useState<string>(prior?.plan ?? plans[0]),
    [date, setDate] = useState(prior?.effective ?? iso(data.end).slice(0, 10));
  const [message, setMessage] = useState("");
  const basis = assessment ??
    prior?.assessment ?? {
      source: "Rule-based",
      model: "taxonomy-v1",
      cached: false,
      reason: "Local evidence review.",
      output: fallback(c),
    };
  const counts =
    prior && prior.decision !== "Rejected" && prior.stage !== "Proposed"
      ? monitor(c, prior.effective, data.start, data.end)
      : null;
  return (
    <section className="panel">
      <div className="section-head">
        <div>
          <div className="eyebrow">
            <BookOpenCheck size={14} /> Officer review
          </div>
          <h2>{c.issue.title}</h2>
        </div>
        <button className="secondary" onClick={() => go("dna", c.id)}>
          Inspect evidence
        </button>
      </div>
      <form
        className="section-body"
        onSubmit={(e) => {
          e.preventDefault();
          if (
            date < iso(data.start).slice(0, 10) ||
            date > iso(data.end).slice(0, 10)
          ) {
            setMessage("Choose a date within the observation period.");
            return;
          }
          const parsed = reviewSchema.safeParse({
            clusterId: c.id,
            decision,
            reason,
            assessment: basis,
            stage: decision === "Rejected" ? "Proposed" : stage,
            plan: decision === "Revised" ? plan : plans[0],
            effective: date,
            updatedAt: new Date().toISOString(),
          });
          if (!parsed.success) {
            setMessage("Check the decision, status and effective date.");
            return;
          }
          save(parsed.data);
          setMessage("Officer review saved.");
        }}
      >
        <p>
          <b>
            {c.district} · {c.locality}
          </b>
        </p>
        <h3>Reviewed hypothesis</h3>
        <p>{basis.output.hypothesis}</p>
        <small>
          {basis.source} · {basis.model} ·{" "}
          {basis.output.supportingIds.join(", ")}
        </small>
        <h3 className="mt-4">Proposed action</h3>
        {basis.output.interventions.map((action) => (
          <p key={action}>{action}</p>
        ))}
        <div className="form-grid">
          <label>
            Review decision
            <select
              value={decision}
              onChange={(e) => {
                setDecision(e.target.value);
                if (e.target.value === "Revised" && plan === plans[0])
                  setPlan(plans[1]);
              }}
            >
              {decisions.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          <label>
            Officer feedback
            <select value={reason} onChange={(e) => setReason(e.target.value)}>
              {reasons.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          {decision === "Revised" && (
            <label>
              Revised intervention
              <select value={plan} onChange={(e) => setPlan(e.target.value)}>
                {plans.slice(1).map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
          )}
          {decision !== "Rejected" && (
            <label>
              Intervention status
              <select value={stage} onChange={(e) => setStage(e.target.value)}>
                {stages.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
          )}
          <label>
            Effective date in pilot
            <input
              required
              type="date"
              min={iso(data.start).slice(0, 10)}
              max={iso(data.end).slice(0, 10)}
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </label>
        </div>
        <div className="actions">
          <button className="primary" type="submit">
            Save review
          </button>
          <span role="status">{message}</span>
        </div>
      </form>
      {prior && (
        <div className="monitor">
          <h3>Recurrence monitoring</h3>
          <p>
            {counts
              ? counts.before +
                " echoes in the seven days before · " +
                counts.after +
                " in the seven days after the effective date."
              : "Insufficient data. Monitoring needs a started intervention and seven observed days on each side of its effective date."}
          </p>
          {counts && (
            <small>
              Counts describe timing. They cannot establish intervention impact.
            </small>
          )}
        </div>
      )}
    </section>
  );
}
export function Ledger({
  data,
  selected,
  reviews,
  save,
  local,
  assessment,
}: {
  assessment?: Envelope;
  data: Analysis;
  selected?: Cluster;
  reviews: Review[];
  save: (r: Review) => void;
  local: boolean;
}) {
  const rows = reviews.flatMap((r) => {
    const c = data.clusters.find((c) => c.id === r.clusterId);
    return c ? [{ r, c }] : [];
  });
  return (
    <>
      <p className="notice">
        {local
          ? "Synthetic review decisions persist in this browser tab’s session."
          : "Imported reviews stay in memory until you reload or replace the dataset."}
      </p>
      {data.clusters.length > 0 && (
        <label className="choose">
          Cluster to review
          <select
            value={selected?.id ?? ""}
            onChange={(e) => go("ledger", e.target.value)}
          >
            <option value="">Select a recurring cluster</option>
            {data.clusters.map((c) => (
              <option key={c.id} value={c.id}>
                {c.issue.title} · {c.district} · {c.locality} · {c.id}
              </option>
            ))}
          </select>
        </label>
      )}
      {selected && (
        <Editor
          key={selected.id}
          data={data}
          c={selected}
          assessment={assessment}
          prior={reviews.find((r) => r.clusterId === selected.id)}
          save={save}
        />
      )}
      <section className="panel">
        <div className="section-head">
          <h2>Intervention register</h2>
          <span className="pill neutral">{rows.length} reviewed</span>
        </div>
        {rows.length ? (
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th>Cluster</th>
                  <th>Decision</th>
                  <th>Status</th>
                  <th>Effective date</th>
                  <th>Updated (UTC)</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ r, c }) => (
                  <tr key={r.clusterId}>
                    <td>
                      <button
                        className="text-button"
                        onClick={() => go("ledger", c.id)}
                      >
                        {c.issue.title} · {c.district}
                      </button>
                      <small>{r.reason}</small>
                    </td>
                    <td>
                      {r.decision}
                      <small>{r.plan}</small>
                    </td>
                    <td>{r.decision === "Rejected" ? "No action" : r.stage}</td>
                    <td>{r.effective}</td>
                    <td>
                      {iso(
                        Math.floor(Date.parse(r.updatedAt) / DAY) * DAY,
                      ).slice(0, 10)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="empty">
            No reviews recorded in this selection. Select a cluster to review
            its proposed intervention.
          </p>
        )}
      </section>
    </>
  );
}
