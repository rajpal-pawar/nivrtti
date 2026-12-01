import { DAY, type Report } from "./model";
import { signature, type Signature } from "./similarity";
import {
  defaults,
  duplicateOf,
  precedingClosure,
  type Settings,
  type Echo,
  type Duplicate,
} from "./echo";
import { trend } from "./trends";

export function analyze(
  reports: Report[],
  end: number,
  start: number,
  settings: Settings = defaults,
) {
  const records = reports
    .map(signature)
    .sort((a, b) => a.time - b.time || a.id.localeCompare(b.id));
  const groups = new Map<string, Signature[]>();
  for (const row of records) {
    const key = [row.district, row.locality, row.issue?.key ?? "unmapped"].join(
      "|",
    );
    const group = groups.get(key) ?? [];
    group.push(row);
    groups.set(key, group);
  }
  const duplicates: Duplicate[] = [];
  const echoes: Echo[] = [];
  const clusters: Cluster[] = [];
  const unique: Signature[] = [];
  for (const group of groups.values()) {
    const kept: Signature[] = [];
    let episode: Signature[] = [];
    let links: Echo[] = [];
    function finish() {
      const first = episode[0];
      if (episode.length < 2 || !first?.issue) return;
      const signal = trend(
        episode.map((r) => r.time),
        end,
        start,
      );
      const reopened = episode.filter((r) => r.status === "Reopened").length;
      const weights = {
        volume: Math.min(30, episode.length * 2),
        recurrence: Math.min(35, links.length * 5),
        reopening: Math.min(15, reopened * 5),
        trend: signal.emerging ? 20 : 0,
      };
      clusters.push({
        id: first.id,
        issue: first.issue,
        district: first.district,
        locality: first.locality,
        rows: episode,
        echoes: links,
        reopened,
        trend: signal,
        weights,
        score: Object.values(weights).reduce((a, b) => a + b, 0),
      });
    }
    for (const row of group) {
      const duplicate = duplicateOf(row, kept);
      if (duplicate) {
        duplicates.push(duplicate);
        continue;
      }
      if (
        episode.length &&
        row.time - episode[episode.length - 1].time > settings.episodeDays * DAY
      ) {
        finish();
        episode = [];
        links = [];
      }
      const echo = precedingClosure(row, kept, settings);
      if (echo) {
        echoes.push(echo);
        links.push(echo);
      }
      episode.push(row);
      kept.push(row);
      unique.push(row);
    }
    finish();
  }
  clusters.sort(
    (a, b) =>
      b.score - a.score ||
      b.echoes.length - a.echoes.length ||
      a.id.localeCompare(b.id),
  );
  return {
    records,
    clusters,
    duplicates,
    unique,
    echoes: echoes.sort((a, b) => b.later.time - a.later.time),
    start,
    end,
  };
}
type KnownIssue = NonNullable<Signature["issue"]>;
export type Cluster = {
  id: string;
  district: Report["district"];
  locality: Report["locality"];
  issue: KnownIssue;
  rows: Signature[];
  echoes: Echo[];
  reopened: number;
  score: number;
  trend: ReturnType<typeof trend>;
  weights: {
    volume: number;
    recurrence: number;
    reopening: number;
    trend: number;
  };
};
export type Analysis = ReturnType<typeof analyze>;
