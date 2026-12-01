import { z } from "zod";
import { DAY } from "./model";
import { analysisEnvelope } from "./reasoning";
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
export const reviewSchema = z
  .strictObject({
    clusterId: z.string().regex(/^(NV|IMP)-\d{1,6}$/),
    decision: z.enum(decisions),
    stage: z.enum(stages),
    reason: z.enum(reasons),
    plan: z.enum(plans),
    assessment: analysisEnvelope.optional(),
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
  )
    return null;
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
    reviewed: rows.length,
    closed: actionable.filter((r) => r.stage === "Closed").length,
    actionable: actionable.length,
  };
}
