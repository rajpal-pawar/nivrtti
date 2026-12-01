import { randomUUID } from "node:crypto";
import { analyze } from "../domain/clusters";
import { synthetic, START, END } from "../data/synthetic";
import {
  evidence,
  fallback,
  validateReasoning,
  type AssistantFocus,
  type Envelope,
} from "../domain/reasoning";
import { redact } from "../domain/privacy";
import { resolveAiConfig } from "./ai/config";
import { BoundedCache } from "./ai/cache";
import { ProcessRateLimiter } from "./ai/rateLimit";
import { PROMPT_VERSION, SCHEMA_VERSION } from "./ai/prompt";
import { hashOutput, recordAudit } from "./ai/audit";
import { groqProvider } from "./ai/providers/groq";
import { geminiProvider } from "./ai/providers/gemini";
import { ProviderError } from "./ai/types";

const DATASET_VERSION = "synthetic-v1";
const ANALYSIS_VERSION = "analysis-v2";

const clusters = analyze(synthetic(), END, START).clusters;
const cache = new BoundedCache<Envelope>(200);
const pending = new Map<string, Promise<Envelope>>();
const limiter = new ProcessRateLimiter(8, 2);

export function resetAssistantStateForTests(): void {
  cache.clear();
  pending.clear();
  limiter.reset();
}

function buildFallbackEnvelope(
  cluster: (typeof clusters)[number],
  reason: string,
  requestId: string,
  focus: AssistantFocus,
  durationMs: number,
  provider: "Groq" | "Gemini" | "Rule-based",
): Envelope {
  const output = fallback(cluster);
  recordAudit({
    requestId,
    at: new Date().toISOString(),
    clusterId: cluster.id,
    focus,
    provider,
    model: "taxonomy-v2",
    promptVersion: PROMPT_VERSION,
    schemaVersion: SCHEMA_VERSION,
    usedFallback: true,
    cached: false,
    validationOutcome: "fallback",
    durationMs,
    evidenceIds: output.supportingIds,
    reason,
    outputDigest: hashOutput(output),
  });
  return {
    source: "Rule-based",
    model: "taxonomy-v2",
    cached: false,
    reason,
    requestId,
    promptVersion: PROMPT_VERSION,
    schemaVersion: SCHEMA_VERSION,
    focus,
    latencyMs: durationMs,
    output,
  };
}

function reasonForProviderError(
  providerName: "Groq" | "Gemini",
  err: unknown,
): string {
  if (err instanceof ProviderError) {
    if (err.kind === "auth") {
      return `${providerName} credentials or model access rejected.`;
    }
    if (err.kind === "rate_limit") {
      return `${providerName} rate limit reached; showing rule-based assessment.`;
    }
    if (err.kind === "timeout") {
      return `${providerName} request timed out; showing rule-based assessment.`;
    }
    if (err.kind === "invalid_output") {
      return `${providerName} output failed schema checks; showing rule-based assessment.`;
    }
  }
  return "Model unavailable or evidence validation failed.";
}

export async function assist(
  id: string,
  options: { focus?: AssistantFocus } = {},
): Promise<Envelope | null> {
  const startedAt = Date.now();
  const focus: AssistantFocus = options.focus ?? "overview";
  const cluster = clusters.find((c) => c.id === id);
  if (!cluster) return null;

  const requestId = "REQ-" + randomUUID().slice(0, 8);
  const cfg = resolveAiConfig();
  const provider = cfg.provider === "gemini" ? geminiProvider : groqProvider;

  if (!cfg.apiKey) {
    const label = cfg.provider === "gemini" ? "Gemini" : "Groq";
    return buildFallbackEnvelope(
      cluster,
      `${label} credentials are unconfigured.`,
      requestId,
      focus,
      Date.now() - startedAt,
      "Rule-based",
    );
  }

  const cacheKey = [
    DATASET_VERSION,
    ANALYSIS_VERSION,
    cfg.provider,
    cfg.model,
    PROMPT_VERSION,
    SCHEMA_VERSION,
    focus,
    id,
  ].join("/");

  const hit = cache.get(cacheKey);
  if (hit) {
    const cachedEnvelope: Envelope = {
      ...hit,
      cached: true,
      requestId,
      latencyMs: Date.now() - startedAt,
    };
    recordAudit({
      requestId,
      at: new Date().toISOString(),
      clusterId: cluster.id,
      focus,
      provider: hit.source,
      model: hit.model,
      promptVersion: PROMPT_VERSION,
      schemaVersion: SCHEMA_VERSION,
      usedFallback: false,
      cached: true,
      validationOutcome: "validated",
      durationMs: Date.now() - startedAt,
      evidenceIds: hit.output.supportingIds,
      reason: "Served from bounded server cache.",
      outputDigest: hashOutput(hit.output),
    });
    return cachedEnvelope;
  }

  const inflight = pending.get(cacheKey);
  if (inflight) return inflight;

  if (!limiter.tryAcquire()) {
    return buildFallbackEnvelope(
      cluster,
      "The demo model request limit was reached.",
      requestId,
      focus,
      Date.now() - startedAt,
      provider.name,
    );
  }

  const rows = evidence(cluster);
  const evidenceItems = rows.map((r) => ({
    id: r.id,
    text: redact(r.text).slice(0, 280),
    filed: r.createdAt,
    closure: r.resolvedAt,
    status: r.status,
    language: r.language,
  }));
  const allowedIds = new Set(rows.map((r) => r.id));

  const run = async (): Promise<Envelope> => {
    try {
      const raw = await provider.generate({
        cluster,
        evidence: evidenceItems,
        focus,
        apiKey: cfg.apiKey!,
        model: cfg.model,
      });
      const output = validateReasoning(raw, allowedIds);
      const durationMs = Date.now() - startedAt;
      const response: Envelope = {
        source: provider.name,
        model: cfg.model,
        cached: false,
        reason: "Validated against supplied synthetic evidence.",
        requestId,
        promptVersion: PROMPT_VERSION,
        schemaVersion: SCHEMA_VERSION,
        focus,
        latencyMs: durationMs,
        output,
      };
      const digest = hashOutput(output);
      recordAudit({
        requestId,
        at: new Date().toISOString(),
        clusterId: cluster.id,
        focus,
        provider: provider.name,
        model: cfg.model,
        promptVersion: PROMPT_VERSION,
        schemaVersion: SCHEMA_VERSION,
        usedFallback: false,
        cached: false,
        validationOutcome: "validated",
        durationMs,
        evidenceIds: output.supportingIds,
        reason: response.reason,
        outputDigest: digest,
      });
      console.info(
        JSON.stringify({
          event: "validated_model_output",
          requestId,
          version: cacheKey,
          provider: provider.name,
          model: cfg.model,
          evidenceIds: output.supportingIds,
          at: new Date().toISOString(),
          outputDigest: digest,
        }),
      );
      cache.set(cacheKey, response);
      return response;
    } catch (err) {
      const durationMs = Date.now() - startedAt;
      const reason = reasonForProviderError(provider.name, err);
      const outcome =
        err instanceof ProviderError && err.kind === "invalid_output"
          ? "rejected"
          : "fallback";
      const fallbackOutput = fallback(cluster);
      recordAudit({
        requestId,
        at: new Date().toISOString(),
        clusterId: cluster.id,
        focus,
        provider: provider.name,
        model: cfg.model,
        promptVersion: PROMPT_VERSION,
        schemaVersion: SCHEMA_VERSION,
        usedFallback: true,
        cached: false,
        validationOutcome: outcome,
        durationMs,
        evidenceIds: fallbackOutput.supportingIds,
        reason,
        outputDigest: hashOutput(fallbackOutput),
      });
      return {
        source: "Rule-based",
        model: "taxonomy-v2",
        cached: false,
        reason,
        requestId,
        promptVersion: PROMPT_VERSION,
        schemaVersion: SCHEMA_VERSION,
        focus,
        latencyMs: durationMs,
        output: fallbackOutput,
      };
    } finally {
      limiter.release();
    }
  };

  const task = run().finally(() => pending.delete(cacheKey));
  pending.set(cacheKey, task);
  return task;
}
