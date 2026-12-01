import { createHash } from "node:crypto";
import type { AssistantFocus } from "../../domain/reasoning";

export type AuditEntry = {
  requestId: string;
  at: string;
  clusterId: string;
  focus: AssistantFocus;
  provider: "Groq" | "Gemini" | "Rule-based";
  model: string;
  promptVersion: string;
  schemaVersion: string;
  usedFallback: boolean;
  cached: boolean;
  validationOutcome: "validated" | "fallback" | "rejected";
  durationMs: number;
  evidenceIds: string[];
  reason: string;
  outputDigest: string;
};

const MAX_AUDIT_ENTRIES = 100;
const auditRing: AuditEntry[] = [];

export function hashOutput(payload: unknown): string {
  return createHash("sha256")
    .update(JSON.stringify(payload))
    .digest("hex");
}

export function recordAudit(entry: AuditEntry): void {
  auditRing.unshift(entry);
  if (auditRing.length > MAX_AUDIT_ENTRIES) {
    auditRing.length = MAX_AUDIT_ENTRIES;
  }
}

export function listAuditEntries(limit = 40): AuditEntry[] {
  return auditRing.slice(0, limit);
}

export function clearAuditEntries(): void {
  auditRing.length = 0;
}
