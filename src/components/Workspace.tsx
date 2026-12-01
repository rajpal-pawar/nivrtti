"use client";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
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
import { synthetic, START, END } from "../data/synthetic";
import { observation } from "../data/import";
import { analyze } from "../domain/clusters";
import { defaults } from "../domain/echo";
import { dateLabel, DISTRICTS, type Report } from "../domain/model";
import type { Envelope } from "../domain/reasoning";
import { readLedger, type Review } from "../domain/ledger";
import { navigation, go, getRoute, listen, type View } from "./navigation";
import { listenLedger, sessionSnapshot, storeReviews } from "./session";
import { Briefing } from "./Briefing";
import { Explorer } from "./Explorer";
import { ClusterTable } from "./ui";
import { ClusterDetail } from "./ClusterDetail";
import { Echo } from "./Echo";
import { Ledger } from "./Ledger";
import { Geography } from "./Geography";
import { Trust } from "./Trust";
const demo = synthetic();
const descriptions: Record<View, string> = {
  briefing:
    "Recurring service failures and the interventions that warrant attention.",
  explorer:
    "Search multilingual reports and inspect the records behind each signal.",
  dna: "Trace recurring patterns to their service, locality and supporting evidence.",
  echo: "Inspect grievances that returned after an earlier case was marked resolved.",
  geography:
    "Compare the geographic concentration of recurring service failures.",
  ledger:
    "Review hypotheses, record interventions and monitor subsequent recurrence.",
  trust:
    "Inspect evaluation measures, privacy controls and the limits of the evidence.",
};
const serverRoute = () => "",
  serverLedger = () => null;
export default function Workspace() {
  const route = useSyncExternalStore(listen, getRoute, serverRoute),
    [viewId, clusterId] = route.split("/");
  const item = navigation.find((n) => n.id === viewId) ?? navigation[0],
    view = item.id;
  const [mobile, setMobile] = useState(false),
    [district, setDistrict] = useState(""),
    [days, setDays] = useState(defaults.windowDays);
  const [imported, setImported] = useState<Report[] | null>(null),
    [privateReviews, setPrivateReviews] = useState<Review[]>([]),
    [storageWarning, setStorageWarning] = useState(false);
  const [handoff, setHandoff] = useState<{
    id: string;
    assessment: Envelope;
  } | null>(null);
  const snapshot = useSyncExternalStore(
    listenLedger,
    sessionSnapshot,
    serverLedger,
  );
  const stored = useMemo(() => readLedger(snapshot), [snapshot]),
    reviews = imported ? privateReviews : stored;
  const data = useMemo(() => {
    const records = imported ?? demo;
    const time = imported ? observation(records) : { start: START, end: END };
    return analyze(
      records.filter((r) => !district || r.district === district),
      time.end,
      time.start,
      { ...defaults, windowDays: days },
    );
  }, [imported, district, days]);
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
  function save(r: Review) {
    const next = [r, ...reviews.filter((x) => x.clusterId !== r.clusterId)];
    if (imported) setPrivateReviews(next);
    else setStorageWarning(!storeReviews(next));
  }
  function changeData(rows: Report[] | null) {
    setHandoff(null);
    setImported(rows);
    setPrivateReviews([]);
    setDistrict("");
    setDays(defaults.windowDays);
  }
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
            <Fingerprint size={32} strokeWidth={1.5} />
          </div>
          <div>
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
        <div className="side-rule" />
        <nav aria-label="Workspace navigation">
          {navigation.map((n, i) => (
            <div key={n.id}>
              {(i === 0 || i === 5) && (
                <p className="nav-group">
                  {i === 0 ? "Intelligence" : "Governance"}
                </p>
              )}
              <a
                href={"#" + n.id}
                aria-current={n.id === view ? "page" : undefined}
                className={"nav-link" + (n.id === view ? " active" : "")}
                onClick={() => setMobile(false)}
              >
                <n.icon size={18} />
                {n.title}
              </a>
            </div>
          ))}
        </nav>
        <div className="side-bottom">
          <div className="office-icon">
            <Building2 size={18} />
          </div>
          <div>
            <strong>Officer workspace</strong>
            <small>Madhya Pradesh</small>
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
            <span>Workspace</span>
            <ChevronRight size={13} />
            <b>{item.title}</b>
          </div>
          <div className="top-right">
            <span className={"source-pill" + (imported ? " imported" : "")}>
              <FlaskConical size={14} />
              {imported ? "Local CSV" : "Synthetic demo"}
            </span>
            <span className="avatar" aria-label="Prevention officer">
              PO
            </span>
          </div>
        </header>
        <main id="main-content" tabIndex={-1}>
          <div className="page-intro">
            <div>
              <div className="eyebrow region">
                <span className="dash" /> MP · Public service management
              </div>
              <h1 tabIndex={-1} ref={title}>
                {item.title}
              </h1>
              <p>{descriptions[view]}</p>
            </div>
          </div>
          <div className="scope-row">
            <label className="district">
              <MapPin size={15} />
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
              <CalendarDays size={15} />
              {dateLabel(data.start)} – {dateLabel(data.end, true)}
            </span>
            {imported && (
              <button onClick={() => changeData(null)}>
                Return to synthetic demo
              </button>
            )}
          </div>
          {storageWarning && (
            <p role="status" className="notice">
              Browser storage is unavailable. Reviews are kept in memory until
              reload.
            </p>
          )}
          {view === "briefing" && <Briefing data={data} />}
          {view === "explorer" && (
            <Explorer data={data} onImport={changeData} />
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
                  <h2>Recurring issue clusters</h2>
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
          {view === "geography" && <Geography data={data} />}
          {view === "ledger" && (
            <Ledger
              data={data}
              selected={selected}
              assessment={
                handoff?.id === selected?.id ? handoff?.assessment : undefined
              }
              reviews={reviews}
              save={save}
              local={!imported}
            />
          )}
          {view === "trust" && (
            <Trust
              data={data}
              reviews={inScope}
              local={!imported}
              reset={() => {
                if (imported) setPrivateReviews([]);
                else storeReviews([]);
              }}
            />
          )}
          <footer>
            <span>
              <Database size={14} />
              {imported ? "Local de-identified CSV" : "Synthetic pilot dataset"}
            </span>
            <span>
              <ShieldCheck size={14} />
              Human-reviewed interventions
            </span>
          </footer>
        </main>
      </div>
    </div>
  );
}
