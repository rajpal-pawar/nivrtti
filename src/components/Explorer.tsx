import { useState } from "react";
import { FileUp, Search } from "lucide-react";
import {
  dateLabel,
  LANGUAGES,
  SERVICES,
  STATUSES,
  type Report,
} from "../domain/model";
import type { Analysis } from "../domain/clusters";
import { normalize } from "../domain/taxonomy";
import { exampleCsv, importCsv, MAX_BYTES } from "../data/import";
export function Explorer({
  data,
  onImport,
}: {
  data: Analysis;
  onImport: (rows: Report[]) => void;
}) {
  const [search, setSearch] = useState(""),
    [service, setService] = useState(""),
    [status, setStatus] = useState(""),
    [lang, setLang] = useState("");
  const [page, setPage] = useState(0),
    [message, setMessage] = useState(""),
    [importing, setImporting] = useState(false);
  const matches = data.records
    .filter(
      (r) =>
        (!service || (r.issue?.service ?? "Unmapped") === service) &&
        (!lang || r.language === lang) &&
        (!status || r.status === status) &&
        normalize(
          [r.id, r.text, r.district, r.issue?.title].join(" "),
        ).includes(normalize(search)),
    )
    .toReversed();
  const last = Math.max(0, Math.ceil(matches.length / 15) - 1),
    current = Math.min(last, page);
  const duplicates = new Map(data.duplicates.map((d) => [d.report.id, d]));
  const related = new Set(
    data.clusters.flatMap((c) => c.rows.map((r) => r.id)),
  );
  const echoes = new Set(data.echoes.map((e) => e.later.id));
  return (
    <>
      <section className="panel">
        <div className="section-head">
          <h2>Grievance records</h2>
          <button
            className="secondary"
            aria-expanded={importing}
            onClick={() => setImporting(!importing)}
          >
            <FileUp size={16} />
            Import CSV
          </button>
        </div>
        {importing && (
          <div className="import-box">
            <h3>Open a de-identified CSV</h3>
            <p>
              Use pseudonymous IDs and zone-level locations. Remove names and
              addresses before import. Pattern redaction can miss identifying
              details. Imported text stays in this tab’s memory and is excluded
              from model requests.
            </p>
            <a
              download="nivrtti-example.csv"
              href={
                "data:text/csv;charset=utf-8," +
                encodeURIComponent(exampleCsv())
              }
            >
              Download example CSV
            </a>
            <label>
              Choose CSV · 256 KiB and 500 records maximum
              <input
                type="file"
                accept=".csv,text/csv"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (!file) return;
                  try {
                    if (file.size > MAX_BYTES)
                      throw new Error("File exceeds 256 KiB.");
                    const rows = importCsv(await file.text());
                    onImport(rows);
                    setMessage(
                      "Imported " + rows.length + " redacted records.",
                    );
                  } catch (err) {
                    setMessage(
                      err instanceof Error ? err.message : "Import failed.",
                    );
                  }
                }}
              />
            </label>
            <p role="status">{message}</p>
          </div>
        )}
        <div className="filters">
          <label className="search">
            <Search size={17} />
            <input
              aria-label="Search grievances"
              placeholder="Search text or report ID"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(0);
              }}
            />
          </label>
          {[
            {
              name: "service",
              value: service,
              set: setService,
              options: [...SERVICES, "Unmapped"],
            },
            {
              name: "status",
              value: status,
              set: setStatus,
              options: STATUSES,
            },
            { name: "language", value: lang, set: setLang, options: LANGUAGES },
          ].map((f) => (
            <select
              key={f.name}
              aria-label={"Filter by " + f.name}
              value={f.value}
              onChange={(e) => {
                f.set(e.target.value);
                setPage(0);
              }}
            >
              <option value="">
                All {f.name === "status" ? "statuses" : f.name + "s"}
              </option>
              {f.options.map((o) => (
                <option key={o}>{o}</option>
              ))}
            </select>
          ))}
        </div>
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>Report / filing date</th>
                <th>Redacted grievance</th>
                <th>Location</th>
                <th>Case status</th>
              </tr>
            </thead>
            <tbody>
              {matches.slice(current * 15, current * 15 + 15).map((r) => (
                <tr key={r.id}>
                  <td>
                    <strong>{r.id}</strong>
                    <small>{dateLabel(r.createdAt, true)}</small>
                  </td>
                  <td>
                    {r.text}
                    <small>
                      {r.language} · {r.department} ·{" "}
                      {r.issue?.title ?? "Unmapped"}
                    </small>
                  </td>
                  <td>
                    {r.district}
                    <small>{r.locality}</small>
                  </td>
                  <td>
                    {r.status}
                    <small>
                      {duplicates.has(r.id)
                        ? duplicates.get(r.id)?.kind +
                          " duplicate of " +
                          duplicates.get(r.id)?.original.id
                        : echoes.has(r.id)
                          ? "Post-resolution echo"
                          : r.status === "Reopened"
                            ? "Reopened after closure"
                            : related.has(r.id)
                              ? "Independent related report"
                              : "Separate report"}
                    </small>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!matches.length && (
          <p className="empty">No grievances match these filters.</p>
        )}
        <div className="pager">
          <span>
            {matches.length} records · Page {current + 1} of {last + 1}
          </span>
          <button disabled={current === 0} onClick={() => setPage(current - 1)}>
            Previous
          </button>
          <button
            disabled={current === last}
            onClick={() => setPage(current + 1)}
          >
            Next
          </button>
        </div>
      </section>
    </>
  );
}
