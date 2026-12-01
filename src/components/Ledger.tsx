import { useState } from "react";
import type { Analysis, Cluster } from "../domain/clusters";
import { DAY, iso } from "../domain/model";
import {
  decisions,
  monitor,
  plans,
  reasons,
  reviewSchema,
  stages,
  summarizePrecedents,
  verificationOutcomes,
  type Review,
} from "../domain/ledger";
import { fallback, type Envelope } from "../domain/reasoning";
import { go } from "./navigation";

function Editor({
  c,
  prior,
  data,
  allReviews,
  save,
  assessment,
}: {
  c: Cluster;
  prior?: Review;
  data: Analysis;
  allReviews: Review[];
  save: (r: Review) => void;
  assessment?: Envelope;
}) {
  const [decision, setDecision] = useState<string>(
    prior?.decision ?? "Accepted",
  );
  const [stage, setStage] = useState<string>(prior?.stage ?? "Proposed");
  const [reason, setReason] = useState<string>(prior?.reason ?? reasons[0]);
  const [plan, setPlan] = useState<string>(prior?.plan ?? plans[0]);
  const [assignedRole, setAssignedRole] = useState<string>(
    prior?.assignedRole ?? c.issue.responsibleRole,
  );
  const [verificationOutcome, setVerificationOutcome] = useState<string>(
    prior?.verificationOutcome ?? "Pending",
  );
  const [date, setDate] = useState(prior?.effective ?? iso(data.end).slice(0, 10));
  const [targetDate, setTargetDate] = useState(prior?.targetDate ?? "");
  const [notes, setNotes] = useState(prior?.notes ?? "");
  const [message, setMessage] = useState("");

  const basis = assessment ??
    prior?.assessment ?? {
      source: "Rule-based",
      model: "taxonomy-v2",
      cached: false,
      reason: "Local evidence review.",
      output: fallback(c),
    };

  const precedents = summarizePrecedents(c, allReviews, data.clusters);
  const counts =
    prior && prior.decision !== "Rejected" && prior.stage !== "Proposed"
      ? monitor(c, prior.effective, data.start, data.end)
      : null;

  return (
    <section className="panel">
      <div className="section-head">
        <div>
          <h2>
            Officer review: {c.issue.title} ({c.district} · {c.locality})
          </h2>
          <p className="section-sub">
            Cluster <span className="mono">{c.id}</span> · Basis:{" "}
            {basis.source} ({basis.model})
          </p>
        </div>
        <button className="secondary" onClick={() => go("dna", c.id)}>
          Inspect evidence
        </button>
      </div>

      <form
        className="section-body stack"
        onSubmit={(e) => {
          e.preventDefault();
          if (
            date < iso(data.start).slice(0, 10) ||
            date > iso(data.end).slice(0, 10)
          ) {
            setMessage("Choose an effective date within the observation period.");
            return;
          }
          const resolvedStage =
            decision === "Rejected"
              ? "Proposed"
              : (stage as Review["stage"]);
          const resolvedPlan =
            decision === "Revised"
              ? (plan as Review["plan"])
              : plans[0];
          const nowIso = new Date().toISOString();
          const historyEntry = {
            timestamp: nowIso,
            decision: decision as Review["decision"],
            stage: resolvedStage,
            reason: reason as Review["reason"],
            plan: resolvedPlan,
            ...(notes.trim() ? { note: notes.trim().slice(0, 300) } : {}),
          };
          const priorHistory = prior?.history ?? [];

          const parsed = reviewSchema.safeParse({
            clusterId: c.id,
            decision,
            reason,
            assessment: basis,
            stage: resolvedStage,
            plan: resolvedPlan,
            assignedRole: assignedRole.trim() || c.issue.responsibleRole,
            targetDate: targetDate || undefined,
            notes: notes.trim() || undefined,
            verificationOutcome,
            history: [historyEntry, ...priorHistory].slice(0, 25),
            effective: date,
            updatedAt: nowIso,
          });
          if (!parsed.success) {
            setMessage("Check the decision, status and effective date.");
            return;
          }
          save(parsed.data);
          setMessage("Officer review saved.");
        }}
      >
        {precedents.total > 0 && (
          <div className="panel-muted">
            <strong>Historical session context for {c.issue.service}:</strong>{" "}
            <small>
              {precedents.accepted} accepted, {precedents.revised} revised,{" "}
              {precedents.rejected} rejected across similar clusters in this
              register (local demo context; model does not retrain from reviews).
            </small>
          </div>
        )}

        <div className="two-cols">
          <div className="sub-block">
            <h3>Reviewed hypothesis</h3>
            <p>{basis.output.hypothesis}</p>
            <small style={{ marginTop: "0.45rem" }}>
              Evidence: <span className="mono">{basis.output.supportingIds.join(", ")}</span>
            </small>
          </div>
          <div className="sub-block">
            <h3>Proposed intervention</h3>
            {basis.output.interventions.map((action) => (
              <p key={action}>{action}</p>
            ))}
            <small style={{ marginTop: "0.45rem" }}>
              Suggested role: {basis.output.responsibleRole}
            </small>
          </div>
        </div>

        <div className="form-grid">
          <label>
            Review decision
            <select
              value={decision}
              onChange={(e) => {
                setDecision(e.target.value);
                if (e.target.value === "Revised" && plan === plans[0]) {
                  setPlan(plans[1]);
                }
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
            Assigned service role
            <input
              type="text"
              maxLength={120}
              value={assignedRole}
              onChange={(e) => setAssignedRole(e.target.value)}
            />
          </label>
          <label>
            Field verification outcome
            <select
              value={verificationOutcome}
              onChange={(e) => setVerificationOutcome(e.target.value)}
            >
              {verificationOutcomes.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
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
          <label>
            Target follow-up date (optional)
            <input
              type="date"
              value={targetDate}
              onChange={(e) => setTargetDate(e.target.value)}
            />
          </label>
        </div>

        <label>
          Follow-up observation or rationale (redacted, optional)
          <textarea
            rows={2}
            maxLength={300}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Record field check notes or why the recommendation was accepted, revised or rejected…"
          />
        </label>

        <div className="actions">
          <button className="primary" type="submit">
            Save review
          </button>
          <span role="status">{message}</span>
        </div>
      </form>

      {prior && (
        <div className="monitor stack">
          <div>
            <h3>7-day before/after recurrence monitoring</h3>
            <p>
              {counts
                ? `${counts.before} echoes in the seven days before · ${counts.after} in the seven days after the effective date.`
                : "Insufficient data. Monitoring needs a started intervention and seven observed days on each side of its effective date."}
            </p>
            {counts && (
              <small>
                Counts describe synthetic timing. They cannot establish causal
                government impact.
              </small>
            )}
          </div>
          {prior.history && prior.history.length > 0 && (
            <details>
              <summary>
                Revision history ({prior.history.length} saved{" "}
                {prior.history.length === 1 ? "entry" : "entries"})
              </summary>
              <ul style={{ marginTop: "0.5rem", paddingLeft: "1.1rem" }}>
                {prior.history.map((h) => (
                  <li key={h.timestamp}>
                    <small>
                      {h.timestamp.slice(0, 16).replace("T", " ")} UTC ·{" "}
                      <strong>{h.decision}</strong> ({h.stage}) · {h.reason} ·{" "}
                      {h.plan}
                      {h.note ? ` — "${h.note}"` : ""}
                    </small>
                  </li>
                ))}
              </ul>
            </details>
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
          ? "Demo persistence: synthetic reviews persist in this browser tab’s session storage. A departmental deployment requires authenticated role-based persistence and audit logging."
          : "Imported reviews stay in tab memory until you reload or replace the dataset."}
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
          allReviews={reviews}
          assessment={assessment}
          prior={reviews.find((r) => r.clusterId === selected.id)}
          save={save}
        />
      )}

      <section className="panel">
        <div className="section-head">
          <div>
            <h2>Intervention register</h2>
            <p className="section-sub">
              Traceable officer decisions, assigned roles, verification outcomes
              and revision history
            </p>
          </div>
          <span className="pill neutral">{rows.length} reviewed</span>
        </div>

        {rows.length ? (
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th>Cluster</th>
                  <th>Decision &amp; reason</th>
                  <th>Assigned role &amp; outcome</th>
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
                      <small>{c.locality}</small>
                    </td>
                    <td>
                      {r.decision}
                      <small>
                        {r.reason} · {r.plan}
                      </small>
                    </td>
                    <td>
                      {r.assignedRole ?? c.issue.responsibleRole}
                      <small>
                        Verification: {r.verificationOutcome ?? "Pending"}
                      </small>
                    </td>
                    <td>
                      <span
                        className={
                          "pill " +
                          (r.decision === "Rejected"
                            ? "danger"
                            : r.stage === "Closed"
                              ? "success"
                              : "neutral")
                        }
                      >
                        {r.decision === "Rejected" ? "No action" : r.stage}
                      </span>
                    </td>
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
