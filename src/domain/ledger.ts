import { z } from "zod";
import { DAY } from "./model";
import { analysisEnvelope } from "./reasoning";
import { redact } from "./privacy";
import type { Cluster } from "./clusters";

export const decisions = ["Accepted", "Revised", "Rejected"] as const;
export const stages = ["Proposed", "In progress", "Closed"] as const;
export const reasons = [
  "Evidence supports review",
  "Field verification required",
  "Alternative explanation",
  "Insufficient evidence",
] as const;
export const plans = [
  "Recommended intervention",
  "Field inspection first",
  "Cross-department review",
] as const;
export const verificationOutcomes = [
  "Pending",
  "Confirmed pattern",
  "Alternative cause found",
  "Inconclusive",
] as const;

export const historyEntrySchema = z.strictObject({
  timestamp: z.iso.datetime(),
  decision: z.enum(decisions),
  stage: z.enum(stages),
  reason: z.enum(reasons),
  plan: z.enum(plans),
  note: z.string().trim().max(300).optional(),
});

export type HistoryEntry = z.infer<typeof historyEntrySchema>;

export const reviewSchema = z
  .strictObject({
    clusterId: z.string().regex(/^(NV|IMP)-\d{1,6}$/),
    decision: z.enum(decisions),
    stage: z.enum(stages),
    reason: z.enum(reasons),
    plan: z.enum(plans),
    assessment: analysisEnvelope.optional(),
    assignedRole: z.string().trim().max(120).optional(),
    targetDate: z.union([z.iso.date(), z.literal("")]).optional(),
    notes: z
      .string()
      .trim()
      .max(300)
      .transform(redact)
      .optional(),
    verificationOutcome: z.enum(verificationOutcomes).optional(),
    history: z.array(historyEntrySchema).max(25).optional(),
    effective: z.iso.date(),
    updatedAt: z.iso.datetime(),
  })
  .refine(
    (r) => r.decision !== "Rejected" || r.stage === "Proposed",
    "Rejected actions cannot advance.",
  );

export type Review = z.infer<typeof reviewSchema>;

export const sessionKey = "nivrtti:synthetic-v1:ledger:1";

export function readLedger(raw: string | null): Review[] {
  if (!raw || raw.length > 2_000_000) return [];
  try {
    const result = z.array(reviewSchema).max(500).safeParse(JSON.parse(raw));
    return result.success ? result.data : [];
  } catch {
    return [];
  }
}

export function monitor(
  cluster: Cluster,
  effective: string,
  start: number,
  end: number,
) {
  const boundary = Date.parse(effective + "T00:00:00Z");
  if (
    !Number.isFinite(boundary) ||
    boundary - 7 * DAY < start ||
    boundary + 7 * DAY - 1 > end
  ) {
    return null;
  }
  const count = (from: number) =>
    cluster.echoes.filter(
      (e) => e.later.time >= from && e.later.time < from + 7 * DAY,
    ).length;
  return { before: count(boundary - 7 * DAY), after: count(boundary) };
}

export function reviewMetrics(rows: Review[]) {
  const actionable = rows.filter((r) => r.decision !== "Rejected");
  return {
    accepted: rows.filter((r) => r.decision === "Accepted").length,
    revised: rows.filter((r) => r.decision === "Revised").length,
    rejected: rows.filter((r) => r.decision === "Rejected").length,
    reviewed: rows.length,
    closed: actionable.filter((r) => r.stage === "Closed").length,
    actionable: actionable.length,
  };
}

export function summarizePrecedents(
  cluster: Cluster,
  reviews: Review[],
  allClusters: Cluster[],
) {
  const byId = new Map(allClusters.map((c) => [c.id, c]));
  const matching = reviews.filter((r) => {
    if (r.clusterId === cluster.id) return false;
    const other = byId.get(r.clusterId);
    return (
      other &&
      (other.issue.key === cluster.issue.key ||
        other.issue.service === cluster.issue.service)
    );
  });
  return {
    total: matching.length,
    accepted: matching.filter((r) => r.decision === "Accepted").length,
    revised: matching.filter((r) => r.decision === "Revised").length,
    rejected: matching.filter((r) => r.decision === "Rejected").length,
    recent: matching.slice(0, 3).map((r) => ({
      clusterId: r.clusterId,
      title: byId.get(r.clusterId)?.issue.title ?? r.clusterId,
      district: byId.get(r.clusterId)?.district ?? "",
      decision: r.decision,
      reason: r.reason,
      plan: r.plan,
    })),
  };
}
