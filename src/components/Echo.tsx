import { useState } from "react";
import { Activity, Clock3 } from "lucide-react";
import type { Analysis } from "../domain/clusters";
import { dateLabel } from "../domain/model";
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
  return (
    <>
      <section className="panel">
        <div className="section-head">
          <div>
            <div className="eyebrow">
              <Activity size={14} /> Resolution quality
            </div>
            <h2>Closure-to-recurrence timeline</h2>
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
        <div className="section-body">
          <p>
            {data.echoes.length} distinct later reports match an earlier
            resolved case in the same issue and zone. Each later report links to
            the most recent qualifying closure.
          </p>
        </div>
        {data.echoes.slice(0, limit).map((e) => (
          <article className="echo-row" key={e.later.id}>
            <div className="eyebrow">
              {e.later.district} · {e.later.locality} · {e.later.issue?.title}
            </div>
            <div className="echo-pair">
              <div>
                <small>Previous closure</small>
                <strong>
                  {e.prior.id} · {dateLabel(e.prior.resolvedAt!)}
                </strong>
                <p>{e.prior.text}</p>
              </div>
              <span className="pill neutral">
                <Clock3 size={13} />
                {e.days.toFixed(1)} days
              </span>
              <div>
                <small>Subsequent report</small>
                <strong>
                  {e.later.id} · {dateLabel(e.later.time)}
                </strong>
                <p>{e.later.text}</p>
              </div>
            </div>
            <small>
              Taxonomy and lexical similarity · {e.similarity.toFixed(2)} / 1.00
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
      <section className="panel section-body">
        <h2>Other resolution signals</h2>
        <p>
          {data.duplicates.length} duplicate candidates were excluded.{" "}
          {data.unique.filter((r) => r.status === "Reopened").length} reopened
          records retain their case status and are counted separately.
        </p>
      </section>
    </>
  );
}
