import { DAY, type Report, type Service } from "./model";
import {
  classifyDetailed,
  normalize,
  type ClassificationConfidence,
  type IssueDefinition,
} from "./taxonomy";

export type EvidenceQuality = "Complete" | "Short text" | "Ambiguous" | "Unmapped";

export type GrievanceDna = {
  service: Service;
  issueKey: string | null;
  issueTitle: string;
  subtypeId: string | null;
  subtypeLabel: string | null;
  concepts: string[];
  assets: string[];
  locationCues: string[];
  confidence: ClassificationConfidence | "None";
  ambiguous: boolean;
  evidenceQuality: EvidenceQuality;
};

export type Signature = Report & {
  normalized: string;
  issue: IssueDefinition | undefined;
  dna: GrievanceDna;
  tokens: Set<string>;
  trigrams: Set<string>;
  time: number;
  closure: number | null;
};

function charTrigrams(text: string): Set<string> {
  const compact = text.replace(/\s+/g, " ");
  const out = new Set<string>();
  if (compact.length < 3) {
    if (compact) out.add(compact);
    return out;
  }
  for (let i = 0; i <= compact.length - 3; i++) {
    out.add(compact.slice(i, i + 3));
  }
  return out;
}

function jaccard(a: Set<string>, b: Set<string>): number {
  if (!a.size || !b.size) return 0;
  let common = 0;
  for (const item of a) if (b.has(item)) common++;
  return common / (a.size + b.size - common || 1);
}

function listOverlap(a: readonly string[], b: readonly string[]): {
  jaccard: number;
  intersects: boolean;
  bothPresent: boolean;
} {
  if (!a.length || !b.length) {
    return { jaccard: 0, intersects: false, bothPresent: false };
  }
  const setA = new Set(a);
  const setB = new Set(b);
  let common = 0;
  for (const item of setA) if (setB.has(item)) common++;
  return {
    jaccard: common / (setA.size + setB.size - common || 1),
    intersects: common > 0,
    bothPresent: true,
  };
}

export function signature(record: Report): Signature {
  const normalized = normalize(record.text);
  const tokens = new Set(normalized ? normalized.split(" ") : []);
  const detailed = classifyDetailed(normalized);
  const cls = detailed.classification;

  const evidenceQuality: EvidenceQuality = detailed.ambiguous
    ? "Ambiguous"
    : !cls
      ? "Unmapped"
      : tokens.size < 4
        ? "Short text"
        : "Complete";

  const dna: GrievanceDna = {
    service: cls?.issue.service ?? "Unmapped",
    issueKey: cls?.issue.key ?? null,
    issueTitle: cls?.issue.title ?? (detailed.ambiguous ? "Ambiguous multi-issue" : "Unmapped"),
    subtypeId: cls?.subtypeId ?? null,
    subtypeLabel: cls?.subtypeLabel ?? null,
    concepts: detailed.concepts,
    assets: detailed.assets,
    locationCues: detailed.locationCues,
    confidence: cls?.confidence ?? "None",
    ambiguous: detailed.ambiguous,
    evidenceQuality,
  };

  return {
    ...record,
    normalized,
    issue: cls?.issue,
    dna,
    tokens,
    trigrams: charTrigrams(normalized),
    time: Date.parse(record.createdAt),
    closure: record.resolvedAt ? Date.parse(record.resolvedAt) : null,
  };
}

export function lexical(a: Signature, b: Signature): number {
  return jaccard(a.tokens, b.tokens);
}

export type SimilarityBreakdown = {
  score: number;
  reasons: string[];
  compatible: boolean;
};

function coreIssueConcepts(sig: Signature): string[] {
  return sig.dna.concepts.filter(
    (c) =>
      !c.startsWith("asset_") &&
      !c.startsWith("cue_") &&
      !c.startsWith("time_"),
  );
}

export function explainSimilarity(
  a: Signature,
  b: Signature,
): SimilarityBreakdown {
  if (!a.issue || !b.issue || a.issue.key !== b.issue.key) {
    return { score: 0, reasons: ["Different or unmapped issue category"], compatible: false };
  }

  const reasons: string[] = [`Shared issue (${a.issue.title})`];
  let score = 0.22;

  const coreA = coreIssueConcepts(a);
  const coreB = coreIssueConcepts(b);
  const core = listOverlap(coreA, coreB);
  if (core.bothPresent) {
    score += 0.36 * core.jaccard;
    if (core.intersects) {
      const shared = coreA.filter((c) => coreB.includes(c));
      reasons.push(`Shared multilingual concepts (${shared.join(", ")})`);
    }
  }

  if (a.dna.subtypeId && b.dna.subtypeId) {
    if (a.dna.subtypeId === b.dna.subtypeId) {
      score += 0.18;
      reasons.push(`Compatible failure subtype (${a.dna.subtypeLabel})`);
    } else {
      score -= 0.24;
      reasons.push(
        `Different subtypes (${a.dna.subtypeLabel} vs ${b.dna.subtypeLabel})`,
      );
    }
  }

  const assets = listOverlap(a.dna.assets, b.dna.assets);
  if (assets.bothPresent) {
    if (assets.intersects) {
      score += 0.08;
      reasons.push("Matching infrastructure asset cue");
    } else {
      score -= 0.2;
      reasons.push("Conflicting asset references");
    }
  }

  const cues = listOverlap(a.dna.locationCues, b.dna.locationCues);
  if (cues.bothPresent && cues.intersects) {
    score += 0.06;
    reasons.push("Matching landmark context");
  }

  const lex = lexical(a, b);
  const tri = jaccard(a.trigrams, b.trigrams);
  const surface = 0.6 * lex + 0.4 * tri;
  score += 0.14 * surface;

  if (a.dna.confidence === "Low" || b.dna.confidence === "Low") {
    score -= 0.08;
  }

  const bounded = Math.max(0, Math.min(1, Number(score.toFixed(4))));
  return {
    score: bounded,
    reasons,
    compatible: !assets.bothPresent || assets.intersects,
  };
}

export function similarity(a: Signature, b: Signature): number {
  return explainSimilarity(a, b).score;
}

export type ReportRelationship =
  | "Exact duplicate"
  | "Near-duplicate"
  | "Post-resolution echo"
  | "Recurring service failure"
  | "Related independent report"
  | "Unrelated";

export function classifyRelationship(
  prior: Signature,
  later: Signature,
  threshold = 0.72,
  windowDays = 21,
): ReportRelationship {
  if (prior.district !== later.district || prior.locality !== later.locality) {
    return "Unrelated";
  }
  const deltaMs = later.time - prior.time;
  if (deltaMs >= 0 && deltaMs <= DAY / 4) {
    if (prior.normalized === later.normalized) return "Exact duplicate";
    if (lexical(prior, later) >= 0.85) return "Near-duplicate";
  }
  if (!prior.issue || !later.issue) {
    return "Unrelated";
  }
  if (prior.issue.key !== later.issue.key) {
    return prior.issue.service === later.issue.service
      ? "Related independent report"
      : "Unrelated";
  }
  const score = similarity(prior, later);
  if (
    later.status !== "Reopened" &&
    prior.status === "Resolved" &&
    prior.closure !== null &&
    later.time > prior.closure &&
    (later.time - prior.closure) / DAY <= windowDays &&
    score >= threshold
  ) {
    return "Post-resolution echo";
  }
  if (score >= threshold) return "Recurring service failure";
  return "Related independent report";
}
