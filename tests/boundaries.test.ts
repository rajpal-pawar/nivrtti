import { afterEach, describe, expect, it, vi } from "vitest";
import { exampleCsv, importCsv, MAX_BYTES } from "../src/data/import";
import { redact } from "../src/domain/privacy";
import { analyze } from "../src/domain/clusters";
import { START, END, synthetic } from "../src/data/synthetic";
import { evidence, fallback, validateReasoning } from "../src/domain/reasoning";
import {
  monitor,
  readLedger,
  reviewMetrics,
  summarizePrecedents,
  type Review,
} from "../src/domain/ledger";
import { assist, resetAssistantStateForTests } from "../src/server/assistant";
import { clearAuditEntries, listAuditEntries } from "../src/server/ai/audit";
import { POST as analysisPost } from "../src/app/api/analysis/route";
import { POST as transcribePost } from "../src/app/api/transcribe/route";
import { GET as healthGet } from "../src/app/api/health/route";
import { GET as auditGet } from "../src/app/api/audit/route";
import {
  MAX_AUDIO_BYTES,
  resetSttLimiterForTests,
} from "../src/server/transcribe";

const data = analyze(synthetic(), END, START);
const top = data.clusters[0];

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  resetAssistantStateForTests();
  resetSttLimiterForTests();
  clearAuditEntries();
});

function makeWavBytes(sizeBytes = 64): Uint8Array {
  const bytes = new Uint8Array(sizeBytes);
  bytes.set([0x52, 0x49, 0x46, 0x46]); // RIFF
  bytes.set([0x57, 0x41, 0x56, 0x45], 8); // WAVE
  return bytes;
}

describe("Local CSV boundary", () => {
  it("redacts common identifiers including Devanagari digits", () => {
    expect(
      redact(
        "x@demo.in +91 98765 43210 १२३४-५६७८-९०१२ ABCDE1234F https://example.test",
      ),
    ).not.toMatch(/demo\.in|98765|१२३४|ABCDE|example/);
  });

  it("round trips the import example and quoted commas", () => {
    const rows = importCsv(
      exampleCsv().replace(
        "Low water pressure at the public tap",
        '"Low water pressure, at the tap"',
      ),
    );
    expect(rows).toHaveLength(2);
    expect(rows[0].text).toContain(",");
    expect(rows[1].resolvedAt).toBeNull();
  });

  it("redacts before returning records", () =>
    expect(
      importCsv(
        exampleCsv().replace("at the public tap", "contact x@demo.in"),
      )[0].text,
    ).not.toContain("x@demo.in"));

  it.each([
    ["invalid district", "Indore", "Unknown"],
    ["schema mismatch", "createdAt", "timestamp"],
    ["missing resolved timestamp", "2026-11-05T10:00:00Z", ""],
    ["closure before filing", "2026-11-05T10:00:00Z", "2026-11-01T10:00:00Z"],
    ["duplicate ID", "IMP-2", "IMP-1"],
    ["precise location", "Central zone", "House 42"],
    ["bad ID", "IMP-1", "private-name"],
    ["invalid calendar date", "2026-11-04", "2026-02-31"],
  ])("rejects %s", (_title, from, to) =>
    expect(() => importCsv(exampleCsv().replace(from, to))).toThrow(),
  );

  it("bounds bytes, rows and malformed quoted cells", () => {
    expect(() => importCsv("x".repeat(MAX_BYTES + 1))).toThrow(/256/);
    const [header, first] = exampleCsv().split("\r\n");
    expect(() =>
      importCsv([header, ...Array(501).fill(first)].join("\n")),
    ).toThrow(/500/);
    expect(() => importCsv(exampleCsv() + '"')).toThrow();
  });
});

describe("Synthetic-only assistant (Groq primary & Gemini fallback)", () => {
  it("validates bounded citations and rejects invented IDs in prose", () => {
    const report = fallback(top);
    const ids = new Set(evidence(top).map((r) => r.id));
    expect(validateReasoning(report, ids)).toEqual(report);
    expect(() =>
      validateReasoning({ ...report, supportingIds: ["NV-9999"] }, ids),
    ).toThrow();
    expect(() =>
      validateReasoning({ ...report, hypothesis: "See NV-9999." }, ids),
    ).toThrow();
    expect(() =>
      validateReasoning({ ...report, evidenceExplanation: "Ref NV-9999" }, ids),
    ).toThrow();
  });

  it("returns labelled deterministic results without credentials", async () => {
    vi.stubEnv("AI_PROVIDER", "groq");
    vi.stubEnv("GROQ_API_KEY", "");
    vi.stubEnv("GEMINI_API_KEY", "");
    expect(await assist(top.id)).toMatchObject({
      source: "Rule-based",
      model: "taxonomy-v2",
      output: fallback(top),
    });
    expect(await assist("NV-9999")).toBeNull();
  });

  it("calls Groq with strict JSON schema, validates output, caches by focus/model and records privacy-safe audit", async () => {
    vi.stubEnv("AI_PROVIDER", "groq");
    vi.stubEnv("GROQ_API_KEY", "gsk_synthetic_test_secret");
    vi.stubEnv("GROQ_MODEL", "openai/gpt-oss-120b");

    const sample = fallback(top);
    const spy = vi.spyOn(globalThis, "fetch").mockImplementation(async () =>
      new Response(
        JSON.stringify({
          choices: [{ message: { content: JSON.stringify(sample) } }],
        }),
        { headers: { "Content-Type": "application/json" } },
      ),
    );

    const first = await assist(top.id, { focus: "why_recurring" });
    const second = await assist(top.id, { focus: "why_recurring" });
    const third = await assist(top.id, { focus: "verify_first" });

    expect(first).toMatchObject({
      source: "Groq",
      model: "openai/gpt-oss-120b",
      cached: false,
      focus: "why_recurring",
      output: sample,
    });
    expect(second).toMatchObject({
      source: "Groq",
      cached: true,
      focus: "why_recurring",
    });
    expect(third).toMatchObject({
      source: "Groq",
      cached: false,
      focus: "verify_first",
    });
    expect(spy).toHaveBeenCalledTimes(2);

    const [url, init] = spy.mock.calls[0];
    expect(url).toBe("https://api.groq.com/openai/v1/chat/completions");
    const sent = JSON.parse(String(init?.body));
    expect(sent.response_format.json_schema.strict).toBe(true);
    expect(sent.reasoning_effort).toBe("low");

    const entries = listAuditEntries();
    expect(entries.length).toBe(3);
    expect(JSON.stringify(entries)).not.toContain("gsk_synthetic_test_secret");
    expect(JSON.stringify(entries)).not.toContain(top.rows[0].text);
  });

  it.each([
    [401, "auth failure"],
    [403, "forbidden model"],
    [429, "rate limit"],
  ])("handles Groq HTTP %s (%s) cleanly with labelled fallback", async (status) => {
    vi.stubEnv("AI_PROVIDER", "groq");
    vi.stubEnv("GROQ_API_KEY", "gsk_synthetic_test_secret");
    const spy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response("{}", { status }));

    const result = await assist(top.id);
    expect(result).toMatchObject({
      source: "Rule-based",
      model: "taxonomy-v2",
      output: fallback(top),
    });
    expect(spy).toHaveBeenCalledTimes(1); // Never retry 401/403/429
  });

  it("handles Groq timeout and 5xx gracefully with bounded retry", async () => {
    vi.stubEnv("AI_PROVIDER", "groq");
    vi.stubEnv("GROQ_API_KEY", "gsk_synthetic_test_secret");
    const spy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response("bad gateway", { status: 502 }));

    const result = await assist(top.id);
    expect(result?.source).toBe("Rule-based");
    expect(spy).toHaveBeenCalledTimes(2); // 1 initial + 1 transient 502 retry

    resetAssistantStateForTests();
    const timeoutErr = new Error("timed out");
    timeoutErr.name = "TimeoutError";
    vi.spyOn(globalThis, "fetch").mockRejectedValue(timeoutErr);
    const timedOut = await assist(top.id);
    expect(timedOut?.source).toBe("Rule-based");
    expect(timedOut?.reason).toContain("timed out");
  });

  it("preserves Gemini provider adapter when AI_PROVIDER=gemini and converts ungrounded citations to fallback", async () => {
    vi.stubEnv("AI_PROVIDER", "gemini");
    vi.stubEnv("GEMINI_API_KEY", "synthetic-test-key");
    vi.stubEnv("GEMINI_MODEL", "fixture-model");

    const spy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                role: "model",
                parts: [{ text: JSON.stringify(fallback(top)) }],
              },
              finishReason: "STOP",
            },
          ],
        }),
        { headers: { "Content-Type": "application/json" } },
      ),
    );
    const ok = await assist(top.id);
    expect(ok).toMatchObject({
      source: "Gemini",
      model: "fixture-model",
      cached: false,
    });
    expect(spy).toHaveBeenCalledTimes(1);

    vi.stubEnv("GEMINI_MODEL", "invalid-fixture");
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                role: "model",
                parts: [
                  {
                    text: JSON.stringify({
                      ...fallback(top),
                      supportingIds: ["NV-9999"],
                    }),
                  },
                ],
              },
            },
          ],
        }),
        { headers: { "Content-Type": "application/json" } },
      ),
    );
    expect(await assist(top.id)).toMatchObject({
      source: "Rule-based",
      output: fallback(top),
    });
  });

  it("rejects uploaded text, unknown IDs, oversized bodies and unsupported media", async () => {
    const post = (body: string, type = "application/json") =>
      analysisPost(
        new Request("https://demo.test/api/analysis", {
          method: "POST",
          headers: { "content-type": type },
          body,
        }),
      );
    expect(
      (await post(JSON.stringify({ clusterId: top.id, text: "untrusted" })))
        .status,
    ).toBe(400);
    expect((await post('{"clusterId":"NV-9999"}')).status).toBe(404);
    expect((await post("x".repeat(385))).status).toBe(413);
    expect((await post("hi", "text/plain")).status).toBe(415);
  });

  it("supports proxied x-forwarded-host same-origin requests and blocks cross-origin callers", async () => {
    const proxied = await analysisPost(
      new Request("http://127.0.0.1:8080/api/analysis", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: "https://nivrtti.ai.studio",
          "x-forwarded-host": "nivrtti.ai.studio",
        },
        body: JSON.stringify({ clusterId: top.id }),
      }),
    );
    expect(proxied.status).toBe(200);

    const crossOrigin = await analysisPost(
      new Request("http://127.0.0.1:8080/api/analysis", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: "https://evil.example",
          "x-forwarded-host": "nivrtti.ai.studio",
        },
        body: JSON.stringify({ clusterId: top.id }),
      }),
    );
    expect(crossOrigin.status).toBe(403);
  });
});

describe("Consented speech-to-text boundary", () => {
  it("rejects missing consent, invalid formats, spoofed headers and oversized audio", async () => {
    vi.stubEnv("GROQ_API_KEY", "gsk_synthetic_test_secret");

    const buildForm = (
      bytes: Uint8Array,
      name: string,
      mime: string,
      consent = "true",
    ) => {
      const form = new FormData();
      form.append("consent", consent);
      form.append("language", "auto");
      form.append(
        "file",
        new File([Buffer.from(bytes)], name, { type: mime }),
      );
      return new Request("https://demo.test/api/transcribe", {
        method: "POST",
        body: form,
      });
    };

    const noConsent = await transcribePost(
      buildForm(makeWavBytes(), "demo.wav", "audio/wav", "false"),
    );
    expect(noConsent.status).toBe(400);

    const badExt = await transcribePost(
      buildForm(new TextEncoder().encode("hello"), "note.txt", "text/plain"),
    );
    expect(badExt.status).toBe(415);

    const spoofedHeader = await transcribePost(
      buildForm(
        new TextEncoder().encode("not actually wav bytes"),
        "fake.wav",
        "audio/wav",
      ),
    );
    expect(spoofedHeader.status).toBe(415);

    const oversized = await transcribePost(
      buildForm(
        makeWavBytes(MAX_AUDIO_BYTES + 100),
        "big.wav",
        "audio/wav",
      ),
    );
    expect(oversized.status).toBe(413);
  });

  it("transcribes consented audio via Groq Whisper, redacts PII and handles provider errors", async () => {
    vi.stubEnv("GROQ_API_KEY", "gsk_synthetic_test_secret");
    vi.stubEnv("GROQ_STT_MODEL", "whisper-large-v3-turbo");

    const spy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          text: "Water pressure is low, call +91 98765 43210 or mail officer@demo.in",
        }),
        { headers: { "Content-Type": "application/json" } },
      ),
    );

    const form = new FormData();
    form.append("consent", "true");
    form.append("language", "en");
    form.append(
      "file",
      new File([Buffer.from(makeWavBytes())], "demo.wav", { type: "audio/wav" }),
    );
    const res = await transcribePost(
      new Request("https://demo.test/api/transcribe", {
        method: "POST",
        body: form,
      }),
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as { text: string; redacted: boolean; model: string };
    expect(body.redacted).toBe(true);
    expect(body.model).toBe("whisper-large-v3-turbo");
    expect(body.text).not.toContain("98765");
    expect(body.text).not.toContain("officer@demo.in");
    expect(spy.mock.calls[0][0]).toBe(
      "https://api.groq.com/openai/v1/audio/transcriptions",
    );

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response("rate limited", { status: 429 }),
    );
    const form2 = new FormData();
    form2.append("consent", "true");
    form2.append(
      "file",
      new File([Buffer.from(makeWavBytes())], "demo.wav", { type: "audio/wav" }),
    );
    const rateLimited = await transcribePost(
      new Request("https://demo.test/api/transcribe", {
        method: "POST",
        body: form2,
      }),
    );
    expect(rateLimited.status).toBe(429);
  });
});

describe("Health, audit and Prevention register", () => {
  const review: Review = {
    clusterId: top.id,
    decision: "Accepted",
    reason: "Evidence supports review",
    plan: "Recommended intervention",
    stage: "Closed",
    assignedRole: top.issue.responsibleRole,
    verificationOutcome: "Confirmed pattern",
    effective: "2026-11-18",
    updatedAt: "2026-11-18T12:00:00.000Z",
    history: [
      {
        timestamp: "2026-11-18T12:00:00.000Z",
        decision: "Accepted",
        stage: "Closed",
        reason: "Evidence supports review",
        plan: "Recommended intervention",
      },
    ],
  };

  it("exposes non-secret AI status on health and audit routes", async () => {
    vi.stubEnv("AI_PROVIDER", "groq");
    vi.stubEnv("GROQ_API_KEY", "gsk_super_secret_should_never_leak");
    const healthText = await (await healthGet()).text();
    const auditText = await (await auditGet()).text();
    expect(healthText).not.toContain("gsk_super_secret");
    expect(auditText).not.toContain("gsk_super_secret");
    expect(JSON.parse(healthText).ai).toMatchObject({
      provider: "groq",
      reasoningConfigured: true,
      sttConfigured: true,
    });
  });

  it("round trips structured state with history and discards tampered storage", () => {
    expect(readLedger(JSON.stringify([review]))).toEqual([review]);
    expect(readLedger("{")).toEqual([]);
    expect(readLedger(JSON.stringify([{ ...review, text: "raw" }]))).toEqual(
      [],
    );
    expect(
      readLedger(JSON.stringify([{ ...review, decision: "Rejected" }])),
    ).toEqual([]);
  });

  it("uses reviewed and actionable denominators and summarizes historical precedents", () => {
    const rejected: Review = {
      ...review,
      clusterId: data.clusters[1].id,
      decision: "Rejected",
      stage: "Proposed",
    };
    expect(reviewMetrics([review, rejected])).toEqual({
      accepted: 1,
      revised: 0,
      rejected: 1,
      reviewed: 2,
      actionable: 1,
      closed: 1,
    });
    const precedents = summarizePrecedents(
      data.clusters[1],
      [review],
      data.clusters,
    );
    expect(precedents.total).toBeGreaterThanOrEqual(0);
  });

  it("compares equal windows and withholds incomplete observations", () => {
    const m = monitor(top, review.effective, START, END);
    expect(m?.before).toBeTypeOf("number");
    expect(m?.after).toBeTypeOf("number");
    expect(monitor(top, "2026-11-29", START, END)).toBeNull();
    expect(monitor(top, "2026-09-07", START, END)).toBeNull();
  });
});
