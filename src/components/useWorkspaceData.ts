"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import { observation } from "../data/import";
import { END, START, synthetic } from "../data/synthetic";
import { analyze } from "../domain/clusters";
import { defaults } from "../domain/echo";
import { readLedger, type Review } from "../domain/ledger";
import type { Report } from "../domain/model";
import type { Envelope } from "../domain/reasoning";
import { listenLedger, sessionSnapshot, storeReviews } from "./session";

const demo = synthetic();
const serverLedger = () => null;

export type LocalSourceKind = "csv" | "voice" | null;

export function useWorkspaceData() {
  const [district, setDistrict] = useState("");
  const [days, setDays] = useState(defaults.windowDays);
  const [imported, setImported] = useState<Report[] | null>(null);
  const [localSource, setLocalSource] = useState<LocalSourceKind>(null);
  const [privateReviews, setPrivateReviews] = useState<Review[]>([]);
  const [storageWarning, setStorageWarning] = useState(false);
  const [handoff, setHandoff] = useState<{
    id: string;
    assessment: Envelope;
  } | null>(null);

  const snapshot = useSyncExternalStore(
    listenLedger,
    sessionSnapshot,
    serverLedger,
  );
  const stored = useMemo(() => readLedger(snapshot), [snapshot]);
  const reviews = imported ? privateReviews : stored;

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

  function saveReview(review: Review) {
    const next = [
      review,
      ...reviews.filter((x) => x.clusterId !== review.clusterId),
    ];
    if (imported) {
      setPrivateReviews(next);
    } else {
      setStorageWarning(!storeReviews(next));
    }
  }

  function replaceDataset(
    rows: Report[] | null,
    source: LocalSourceKind = rows ? "csv" : null,
  ) {
    setHandoff(null);
    setImported(rows);
    setLocalSource(source);
    setPrivateReviews([]);
    setDistrict("");
    setDays(defaults.windowDays);
  }

  function appendLocalReport(report: Report) {
    setHandoff(null);
    const base = imported ?? demo;
    setImported([...base, report]);
    setLocalSource(localSource === "csv" ? "csv" : "voice");
  }

  function resetReviews() {
    if (imported) setPrivateReviews([]);
    else storeReviews([]);
  }

  return {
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
  };
}
