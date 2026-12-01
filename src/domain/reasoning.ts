import { z } from "zod";
import type { Cluster } from "./clusters";

const phrase = z.string().trim().min(1).max(650);
const list = z.array(phrase).min(1).max(4);

export const ASSISTANT_FOCUSES = [
  "overview",
  "why_recurring",
  "evidence_support",
  "alternative_causes",
  "verify_first",
  "intervention",
  "measure_effectiveness",
] as const;

export type AssistantFocus = (typeof ASSISTANT_FOCUSES)[number];

export const ASSISTANT_FOCUS_LABELS: Record<AssistantFocus, string> = {
  overview: "Full cluster diagnosis",
  why_recurring: "Why is this issue recurring?",
  evidence_support: "What evidence supports this hypothesis?",
  alternative_causes: "Could there be an alternative cause?",
  verify_first: "What should the department verify first?",
  intervention: "Which preventive intervention fits?",
  measure_effectiveness: "How should its effectiveness be measured?",
};

export const reasoningSchema = z.strictObject({
  hypothesis: phrase,
  supportingIds: z
    .array(z.string().regex(/^(NV|IMP)-\d{1,6}$/))
    .min(1)
    .max(8),
  evidenceExplanation: phrase,
  alternatives: list,
  missingEvidence: list,
  limitations: phrase,
  verification: list,
  interventions: list,
  responsibleRole: phrase,
  indicators: list,
  followUp: phrase,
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
  ) {
    throw new Error("Evidence outside scope");
  }
  return result;
}

export function fallback(cluster: Cluster): Reasoning {
  const ids = evidence(cluster).map((r) => r.id);
  const echoSummary = cluster.echoes.length
    ? `${cluster.echoes.length} post-closure return(s) within the active recurrence window share the "${cluster.dnaSummary.subtypeLabel}" signature in ${cluster.locality}.`
    : `Reports in ${cluster.locality} share the "${cluster.dnaSummary.subtypeLabel}" signature across ${cluster.dnaSummary.languages.join(", ")} text.`;
  return {
    hypothesis: cluster.issue.hypothesis,
    supportingIds: ids,
    evidenceExplanation: `${echoSummary} Cited records (${ids.slice(0, 3).join(", ")}) share core terms and zone-level aggregation.`,
    alternatives: [
      "Independent faults within the same aggregated zone could produce similar reports.",
      "Delayed field log updates or citizen re-submissions for adjacent streets could create temporal clustering.",
    ],
    missingEvidence: [
      "Field repair completion logs and asset-level maintenance identifiers.",
      "Physical inspection readings or route attendance logs from the service unit.",
    ],
    limitations:
      "Taxonomy matches and closure timestamps suggest a pattern at zone level. Field records are needed to establish a root cause.",
    verification: [cluster.issue.verify],
    interventions: [cluster.issue.action],
    responsibleRole: cluster.issue.responsibleRole,
    indicators: [
      "Fewer post-closure reports across equal seven-day observation windows.",
      "Lower reopened ticket ratio on subsequent cycles.",
    ],
    followUp:
      "Re-evaluate post-closure echoes 7 and 14 days after the field check date before closing the preventive action.",
  };
}

export const analysisEnvelope = z.strictObject({
  source: z.enum(["Groq", "Gemini", "Rule-based"]),
  model: z.string().max(120),
  cached: z.boolean(),
  reason: z.string().max(200),
  requestId: z.string().max(80).optional(),
  promptVersion: z.string().max(40).optional(),
  schemaVersion: z.string().max(40).optional(),
  focus: z.enum(ASSISTANT_FOCUSES).optional(),
  latencyMs: z.number().nonnegative().optional(),
  output: reasoningSchema,
});

export type Envelope = z.infer<typeof analysisEnvelope>;
