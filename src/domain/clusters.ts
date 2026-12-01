import { DAY, type Report } from "./model";
import { explainSimilarity, signature, type Signature } from "./similarity";
import {
  defaults,
  duplicateOf,
  precedingClosure,
  type Settings,
  type Echo,
  type Duplicate,
} from "./echo";
import { trend } from "./trends";

export type CausalConfidence = "Moderate" | "Circumstantial" | "Low";

type KnownIssue = NonNullable<Signature["issue"]>;

export type ClusterDnaSummary = {
  service: KnownIssue["service"];
  subtypeLabel: string;
  concepts: string[];
  languages: string[];
  avgSimilarity: number;
  completeEvidenceCount: number;
  ambiguousOrShortCount: number;
};

export type Cluster = {
  id: string;
  district: Report["district"];
  locality: Report["locality"];
  issue: KnownIssue;
  rows: Signature[];
  echoes: Echo[];
  reopened: number;
  score: number;
  causalConfidence: CausalConfidence;
  causalNote: string;
  dnaSummary: ClusterDnaSummary;
  trend: ReturnType<typeof trend>;
  weights: {
    volume: number;
    recurrence: number;
    reopening: number;
    trend: number;
  };
};

function partitionRecords(records: Signature[]): Map<string, Signature[]> {
  const groups = new Map<string, Signature[]>();
  for (const row of records) {
    const key = [
      row.district,
      row.locality,
      row.issue?.key ?? "unmapped",
      row.dna.subtypeId ?? "none",
    ].join("|");
    const group = groups.get(key) ?? [];
    group.push(row);
    groups.set(key, group);
  }
  return groups;
}

function computePriorityWeights(
  episode: Signature[],
  links: Echo[],
  reopened: number,
  signal: ReturnType<typeof trend>,
) {
  return {
    volume: Math.min(30, episode.length * 2),
    recurrence: Math.min(35, links.length * 5),
    reopening: Math.min(15, reopened * 5),
    trend: signal.emerging ? 20 : 0,
  };
}

function assessCausalConfidence(
  episode: Signature[],
  links: Echo[],
  avgSimilarity: number,
): { level: CausalConfidence; note: string } {
  const completeCount = episode.filter(
    (r) => r.dna.evidenceQuality === "Complete",
  ).length;
  if (links.length >= 2 && avgSimilarity >= 0.78 && completeCount >= 2) {
    return {
      level: "Moderate",
      note: "Multiple post-closure returns with consistent multilingual concepts in the same zone; still requires field verification to rule out independent faults.",
    };
  }
  if (links.length >= 1 || episode.some((r) => r.status === "Reopened")) {
    return {
      level: "Circumstantial",
      note: "Temporal association after ticket closure at zone level. Cannot confirm causal link without repair and inspection logs.",
    };
  }
  return {
    level: "Low",
    note: "Co-occurring zone reports without a qualifying post-closure echo. Could reflect separate simultaneous faults.",
  };
}

function summarizeDna(
  issue: KnownIssue,
  episode: Signature[],
  avgSimilarity: number,
): ClusterDnaSummary {
  const concepts = [
    ...new Set(episode.flatMap((r) => r.dna.concepts)),
  ].slice(0, 6);
  const languages = [...new Set(episode.map((r) => r.language))];
  const completeEvidenceCount = episode.filter(
    (r) => r.dna.evidenceQuality === "Complete",
  ).length;
  return {
    service: issue.service,
    subtypeLabel:
      episode[0]?.dna.subtypeLabel ?? issue.subtypes[0]?.label ?? issue.title,
    concepts,
    languages,
    avgSimilarity,
    completeEvidenceCount,
    ambiguousOrShortCount: episode.length - completeEvidenceCount,
  };
}

function buildCluster(
  episode: Signature[],
  links: Echo[],
  end: number,
  start: number,
): Cluster | null {
  const first = episode[0];
  if (episode.length < 2 || !first?.issue) return null;

  const anchor = episode[0];
  const simScores = episode
    .slice(1)
    .map((r) => explainSimilarity(anchor, r).score);
  const avgSimilarity = simScores.length
    ? Number(
        (simScores.reduce((a, b) => a + b, 0) / simScores.length).toFixed(2),
      )
    : 0;

  const signal = trend(
    episode.map((r) => r.time),
    end,
    start,
  );
  const reopened = episode.filter((r) => r.status === "Reopened").length;
  const weights = computePriorityWeights(episode, links, reopened, signal);
  const causal = assessCausalConfidence(episode, links, avgSimilarity);

  return {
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
    causalConfidence: causal.level,
    causalNote: causal.note,
    dnaSummary: summarizeDna(first.issue, episode, avgSimilarity),
  };
}

export function analyze(
  reports: Report[],
  end: number,
  start: number,
  settings: Settings = defaults,
) {
  const records = reports
    .map(signature)
    .sort((a, b) => a.time - b.time || a.id.localeCompare(b.id));
  const groups = partitionRecords(records);

  const duplicates: Duplicate[] = [];
  const echoes: Echo[] = [];
  const clusters: Cluster[] = [];
  const unique: Signature[] = [];

  for (const group of groups.values()) {
    const kept: Signature[] = [];
    let episode: Signature[] = [];
    let links: Echo[] = [];

    const flush = () => {
      const built = buildCluster(episode, links, end, start);
      if (built) clusters.push(built);
    };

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
        flush();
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
    flush();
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

export type Analysis = ReturnType<typeof analyze>;
