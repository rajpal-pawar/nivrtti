"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  Building2,
  CalendarDays,
  ChevronRight,
  Database,
  Fingerprint,
  FlaskConical,
  MapPin,
  Menu,
  PanelLeftClose,
  ShieldCheck,
} from "lucide-react";
import { dateLabel, DISTRICTS } from "../domain/model";
import { defaults } from "../domain/echo";
import { navigation, go, getRoute, listen, type View } from "./navigation";
import { useWorkspaceData } from "./useWorkspaceData";
import { Briefing } from "./Briefing";
import { Explorer } from "./Explorer";
import { ClusterTable } from "./ui";
import { ClusterDetail } from "./ClusterDetail";
import { Echo } from "./Echo";
import { Ledger } from "./Ledger";
import { Geography } from "./Geography";
import { Trust } from "./Trust";

const descriptions: Record<View, string> = {
  briefing:
    "Recurring service failures, Resolution Echoes and priority interventions requiring officer review.",
  explorer:
    "Search multilingual reports, import de-identified CSVs or trial consented demonstration audio.",
  dna: "Trace recurring patterns to canonical concepts, failure subtypes and bounded evidence records.",
  echo: "Inspect grievances that returned strictly after an earlier case was marked resolved.",
  geography:
    "Compare district recurrence patterns using verified WGS84 district-center coordinates.",
  ledger:
    "Record officer decisions, service roles, verification outcomes and before/after recurrence checks.",
  trust:
    "Inspect evaluation denominators, held-out classification F1, before/after impact and model audit logs.",
};

const serverRoute = () => "";

export default function Workspace() {
  const route = useSyncExternalStore(listen, getRoute, serverRoute);
  const [viewId, clusterId] = route.split("/");
  const item = navigation.find((n) => n.id === viewId) ?? navigation[0];
  const view = item.id;

  const [mobile, setMobile] = useState(false);
  const {
    district,
    setDistrict,
    days,
    setDays,
    imported,
    localSource,
    data,
    reviews,
    storageWarning,
    handoff,
    setHandoff,
    saveReview,
    replaceDataset,
    appendLocalReport,
    resetReviews,
  } = useWorkspaceData();

  const selected = data.clusters.find((c) => c.id === clusterId);
  const inScope = reviews.filter((r) =>
    data.clusters.some((c) => c.id === r.clusterId),
  );
  const title = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (route) {
      title.current?.focus({ preventScroll: true });
      window.scrollTo(0, 0);
    }
  }, [route]);

  return (
    <div className="shell">
      <a
        className="skip"
        href="#main-content"
        onClick={(e) => {
          e.preventDefault();
          document.getElementById("main-content")?.focus();
        }}
      >
        Skip to content
      </a>

      <aside className={"sidebar" + (mobile ? " open" : "")}>
        <div className="brand">
          <div className="brand-mark">
            <Fingerprint size={22} strokeWidth={1.75} aria-hidden />
          </div>
          <div className="brand-text">
            <strong>Nivrtti</strong>
            <span lang="hi">निवृत्ति</span>
          </div>
          <button
            className="mobile-close"
            aria-label="Close navigation"
            onClick={() => setMobile(false)}
          >
            <PanelLeftClose size={18} />
          </button>
        </div>

        <nav aria-label="Workspace navigation">
          {navigation.map((n, i) => (
            <div key={n.id}>
              {(i === 0 || i === 5) && (
                <p className="nav-group">
                  {i === 0 ? "Analytics" : "Governance"}
                </p>
              )}
              <a
                href={"#" + n.id}
                aria-current={n.id === view ? "page" : undefined}
                className={"nav-link" + (n.id === view ? " active" : "")}
                onClick={() => setMobile(false)}
              >
                <n.icon size={17} aria-hidden />
                {n.title}
              </a>
            </div>
          ))}
        </nav>

        <div className="side-bottom">
          <div className="office-icon">
            <Building2 size={16} aria-hidden />
          </div>
          <div>
            <strong>Officer workspace</strong>
            <small>Madhya Pradesh · CM Helpline 181</small>
          </div>
        </div>
      </aside>

      <div className="canvas">
        <header className="topbar">
          <button
            className="menu-toggle"
            aria-label="Open navigation"
            aria-expanded={mobile}
            onClick={() => setMobile(!mobile)}
          >
            <Menu size={20} />
          </button>

          <div className="breadcrumb">
            <strong className="mobile-brand">
              Nivrtti <i lang="hi">निवृत्ति</i>
            </strong>
            <span>Public service management</span>
            <ChevronRight size={13} aria-hidden />
            <b>{item.title}</b>
          </div>

          <div className="top-right">
            <span className={"source-pill" + (imported ? " imported" : "")}>
              <FlaskConical size={13} aria-hidden />
              {imported
                ? localSource === "voice"
                  ? "Local audio demo"
                  : "Local CSV"
                : "Synthetic demo"}
            </span>
            <span className="avatar" aria-label="Prevention officer">
              PO
            </span>
          </div>
        </header>

        <main id="main-content" tabIndex={-1}>
          <div className="page-header">
            <div>
              <h1 tabIndex={-1} ref={title}>
                {item.title}
              </h1>
              <p className="page-subtitle">{descriptions[view]}</p>
            </div>

            <div className="scope-row">
              <label className="district">
                <MapPin size={15} aria-hidden />
                <select
                  aria-label="District scope"
                  value={district}
                  onChange={(e) => {
                    setDistrict(e.target.value);
                    if (clusterId) go(view);
                  }}
                >
                  <option value="">All districts</option>
                  {DISTRICTS.map((d) => (
                    <option key={d}>{d}</option>
                  ))}
                </select>
              </label>
              <span className="date-range">
                <CalendarDays size={14} aria-hidden />
                {dateLabel(data.start)} – {dateLabel(data.end, true)}
              </span>
              {imported && (
                <button onClick={() => replaceDataset(null)}>
                  Return to synthetic demo
                </button>
              )}
            </div>
          </div>

          {storageWarning && (
            <p role="status" className="notice warn">
              Browser storage is unavailable. Reviews are kept in memory until
              reload.
            </p>
          )}

          {view === "briefing" && <Briefing data={data} />}

          {view === "explorer" && (
            <Explorer
              data={data}
              onImport={(rows) => replaceDataset(rows, "csv")}
              onAddVoiceReport={appendLocalReport}
            />
          )}

          {view === "dna" &&
            (selected ? (
              <ClusterDetail
                key={[selected.id, days, !!imported].join("-")}
                cluster={selected}
                review={(assessment) => {
                  setHandoff({ id: selected.id, assessment });
                  go("ledger", selected.id);
                }}
                modelEligible={!imported && days === defaults.windowDays}
              />
            ) : (
              <section className="panel">
                <div className="section-head">
                  <div>
                    <h2>Recurring issue clusters</h2>
                    <p className="section-sub">
                      Select any cluster to inspect Grievance DNA, cited
                      evidence and contextual assistant hypotheses
                    </p>
                  </div>
                  <span className="pill neutral">
                    {data.clusters.length} patterns
                  </span>
                </div>
                <ClusterTable clusters={data.clusters} />
              </section>
            ))}

          {view === "echo" && (
            <Echo
              data={data}
              days={days}
              change={(n) => {
                setHandoff(null);
                setDays(n);
              }}
            />
          )}

          {view === "geography" && (
            <Geography
              data={data}
              activeDistrict={district}
              onFilterDistrict={(d) => setDistrict(d)}
            />
          )}

          {view === "ledger" && (
            <Ledger
              data={data}
              selected={selected}
              assessment={
                handoff?.id === selected?.id ? handoff?.assessment : undefined
              }
              reviews={reviews}
              save={saveReview}
              local={!imported}
            />
          )}

          {view === "trust" && (
            <Trust
              data={data}
              reviews={inScope}
              local={!imported}
              reset={resetReviews}
            />
          )}

          <footer>
            <span>
              <Database size={14} aria-hidden />
              {imported
                ? "Local de-identified session data (tab memory only)"
                : "Synthetic pilot dataset (seed 181, 384 reports)"}
            </span>
            <span>
              <ShieldCheck size={14} aria-hidden />
              Human-reviewed interventions · No automated adverse action
            </span>
          </footer>
        </main>
      </div>
    </div>
  );
}
