import { z } from "zod";
import type { Cluster } from "./clusters";
const phrase = z.string().trim().min(1).max(650);
const list = z.array(phrase).min(1).max(4);
export const reasoningSchema = z.strictObject({
  hypothesis: phrase,
  supportingIds: z
    .array(z.string().regex(/^(NV|IMP)-\d{1,6}$/))
    .min(1)
    .max(8),
  alternatives: list,
  limitations: phrase,
  verification: list,
  interventions: list,
  indicators: list,
});
export type Reasoning = z.infer<typeof reasoningSchema>;
export function evidence(cluster: Cluster) {
  const rows = [
    ...cluster.echoes.slice(-3).flatMap((e) => [e.prior, e.later]),
    ...cluster.rows.slice(-4),
  ];
  return [...new Map(rows.map((row) => [row.id, row])).values()].slice(0, 8);
}
export function validateReasoning(input: unknown, ids: Set<string>): Reasoning {
  const result = reasoningSchema.parse(input);
  const citations = [
    ...JSON.stringify(result).matchAll(/\b(?:NV|IMP)-\d+\b/g),
  ].map((m) => m[0]);
  if (
    citations.some((id) => !ids.has(id)) ||
    result.supportingIds.some((id) => !ids.has(id))
  )
    throw new Error("Evidence outside scope");
  return result;
}
export function fallback(cluster: Cluster): Reasoning {
  return {
    hypothesis: cluster.issue.hypothesis,
    supportingIds: evidence(cluster).map((r) => r.id),
    alternatives: [
      "Independent faults within the same aggregated zone could produce similar reports.",
    ],
    limitations:
      "Taxonomy matches and closure timestamps suggest a pattern. Field records are needed to establish a cause.",
    verification: [cluster.issue.verify],
    interventions: [cluster.issue.action],
    indicators: [
      "Fewer post-closure reports across equal seven-day observation windows.",
    ],
  };
}
export const analysisEnvelope = z.strictObject({
  source: z.enum(["Gemini", "Rule-based"]),
  model: z.string().max(120),
  cached: z.boolean(),
  reason: z.string().max(160),
  output: reasoningSchema,
});
export type Envelope = z.infer<typeof analysisEnvelope>;
