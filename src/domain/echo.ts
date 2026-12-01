import { DAY } from "./model";
import { explainSimilarity, lexical, type Signature } from "./similarity";

export const defaults = { windowDays: 21, threshold: 0.72, episodeDays: 28 };
export type Settings = typeof defaults;

export type Echo = {
  prior: Signature;
  later: Signature;
  days: number;
  similarity: number;
  reasons: string[];
};

export type Duplicate = {
  report: Signature;
  original: Signature;
  kind: "Exact" | "Near";
};

export function duplicateOf(
  record: Signature,
  earlier: Signature[],
): Duplicate | undefined {
  for (let i = earlier.length - 1; i >= 0; i--) {
    const prior = earlier[i];
    if (record.time - prior.time > DAY / 4) break;
    if (record.normalized === prior.normalized) {
      return { report: record, original: prior, kind: "Exact" };
    }
    if (lexical(prior, record) >= 0.85) {
      return { report: record, original: prior, kind: "Near" };
    }
  }
  return undefined;
}

export function precedingClosure(
  record: Signature,
  earlier: Signature[],
  settings: Settings,
): Echo | undefined {
  if (record.status === "Reopened" || !record.issue) return undefined;
  let best: Echo | undefined;
  for (const prior of earlier) {
    if (prior.status !== "Resolved" || prior.closure === null) continue;
    const days = (record.time - prior.closure) / DAY;
    if (days <= 0 || days > settings.windowDays) continue;
    const breakdown = explainSimilarity(prior, record);
    if (
      breakdown.compatible &&
      breakdown.score >= settings.threshold &&
      (!best || days < best.days)
    ) {
      best = {
        prior,
        later: record,
        days,
        similarity: breakdown.score,
        reasons: [
          `Filed ${days.toFixed(1)} days after recorded closure of ${prior.id}`,
          `Same aggregated locality (${record.district} · ${record.locality})`,
          ...breakdown.reasons,
        ],
      };
    }
  }
  return best;
}
