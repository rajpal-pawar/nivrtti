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
  type Review,
} from "../src/domain/ledger";
import { assist } from "../src/server/assistant";
import { POST } from "../src/app/api/analysis/route";
const data = analyze(synthetic(), END, START),
  top = data.clusters[0];
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});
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
describe("Synthetic-only assistant", () => {
  it("validates bounded citations and rejects invented IDs in prose", () => {
    const report = fallback(top),
      ids = new Set(evidence(top).map((r) => r.id));
    expect(validateReasoning(report, ids)).toEqual(report);
    expect(() =>
      validateReasoning({ ...report, supportingIds: ["NV-9999"] }, ids),
    ).toThrow();
    expect(() =>
      validateReasoning({ ...report, hypothesis: "See NV-9999." }, ids),
    ).toThrow();
  });
  it("returns labelled deterministic results without credentials", async () => {
    vi.stubEnv("GEMINI_API_KEY", "");
    expect(await assist(top.id)).toMatchObject({
      source: "Rule-based",
      model: "taxonomy-v1",
      output: fallback(top),
    });
    expect(await assist("NV-9999")).toBeNull();
  });
  it("falls back when the provider fails", async () => {
    vi.stubEnv("GEMINI_API_KEY", "synthetic-test-key");
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("offline"));
    expect(await assist(top.id)).toMatchObject({
      source: "Rule-based",
      reason: "Model unavailable or evidence validation failed.",
    });
  });
  it("validates a structured provider response, reuses it and reports cache provenance", async () => {
    vi.stubEnv("GEMINI_API_KEY", "synthetic-test-key");
    vi.stubEnv("GEMINI_MODEL", "fixture-model");
    const provider = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(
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
    const first = await assist(top.id),
      second = await assist(top.id);
    expect(first).toMatchObject({
      source: "Gemini",
      model: "fixture-model",
      cached: false,
      output: fallback(top),
    });
    expect(second).toMatchObject({ source: "Gemini", cached: true });
    expect(provider).toHaveBeenCalledTimes(1);
  });
  it("converts ungrounded provider citations into a labelled fallback", async () => {
    vi.stubEnv("GEMINI_API_KEY", "synthetic-test-key");
    vi.stubEnv("GEMINI_MODEL", "invalid-fixture");
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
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
      POST(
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
    expect((await post("x".repeat(257))).status).toBe(413);
    expect((await post("hi", "text/plain")).status).toBe(415);
  });
});
describe("Prevention register", () => {
  const review: Review = {
    clusterId: top.id,
    decision: "Accepted",
    reason: "Evidence supports review",
    plan: "Recommended intervention",
    stage: "Closed",
    effective: "2026-11-18",
    updatedAt: "2026-11-18T12:00:00.000Z",
  };
  it("round trips structured state and discards tampered or unbounded storage", () => {
    expect(readLedger(JSON.stringify([review]))).toEqual([review]);
    expect(readLedger("{")).toEqual([]);
    expect(readLedger(JSON.stringify([{ ...review, text: "raw" }]))).toEqual(
      [],
    );
    expect(
      readLedger(JSON.stringify([{ ...review, decision: "Rejected" }])),
    ).toEqual([]);
  });
  it("uses reviewed and actionable denominators", () =>
    expect(
      reviewMetrics([
        review,
        { ...review, decision: "Rejected", stage: "Proposed" },
      ]),
    ).toEqual({ accepted: 1, reviewed: 2, actionable: 1, closed: 1 }));
  it("compares equal windows and withholds incomplete observations", () => {
    const m = monitor(top, review.effective, START, END);
    expect(m?.before).toBeTypeOf("number");
    expect(m?.after).toBeTypeOf("number");
    expect(monitor(top, "2026-11-29", START, END)).toBeNull();
    expect(monitor(top, "2026-09-07", START, END)).toBeNull();
  });
});
