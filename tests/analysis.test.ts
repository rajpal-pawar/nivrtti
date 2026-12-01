import { describe, expect, it } from "vitest";
import { analyze } from "../src/domain/clusters";
import { defaults } from "../src/domain/echo";
import { classify, classifyDetailed, normalize } from "../src/domain/taxonomy";
import {
  classifyRelationship,
  explainSimilarity,
  signature,
  similarity,
} from "../src/domain/similarity";
import { DAY, iso, type Report } from "../src/domain/model";
import { evaluate, evaluateDetailed, weekly } from "../src/domain/metrics";
import { trend } from "../src/domain/trends";
import { END, START, synthetic } from "../src/data/synthetic";
import { holdout } from "../src/data/evaluation";
import { DISTRICT_COORDS, projectCoordinate, scaleBarWidth100Km } from "../src/domain/geography";

const base = Date.UTC(2026, 8, 7);

function row(id: number, day: number, props: Partial<Report> = {}): Report {
  return {
    id: "NV-" + id,
    text: "Low water pressure in the public tap near the main market square today",
    createdAt: iso(base + day * DAY),
    resolvedAt: null,
    status: "Open",
    district: "Indore",
    locality: "Central zone",
    department: "Urban water",
    language: "English",
    ...props,
  };
}

function run(rows: Report[]) {
  return analyze(rows, base + 84 * DAY - 1, base);
}

const closed = row(1, 0, { status: "Resolved", resolvedAt: iso(base + DAY) });

describe("Grievance DNA and multilingual discrimination", () => {
  it.each([
    ["There is a PIPE LEAK near the bridge", "leak"],
    ["बिजली कट गई है", "power"],
    ["Subah pressure kam tha", "pressure"],
    ["Help desk kab khulta hai", undefined],
    ["Blocked drain and power outage", undefined],
    ["नालियों में कचरा और गड्ढे दोनों हैं", undefined],
  ])("maps %s cleanly without forcing ambiguous labels", (text, key) =>
    expect(classify(normalize(text!))?.key).toBe(key),
  );

  it("retains Hindi vowel marks and exposes Grievance DNA metadata", () => {
    expect(normalize(" पेंशन! ")).toBe("पेंशन");
    const sig = signature(
      row(10, 0, {
        text: "सुबह नल में पानी का दबाव कम है · बाज़ार के पास",
        language: "Hindi",
      }),
    );
    expect(sig.dna.service).toBe("Water supply");
    expect(sig.dna.concepts).toContain("water_pressure");
    expect(sig.dna.concepts).toContain("asset_public_tap");
    expect(sig.dna.concepts).toContain("cue_market");
    expect(sig.dna.evidenceQuality).toBe("Complete");
  });

  it("prevents unrelated failures in the same service or issue category from qualifying as recurrences", () => {
    const handpump = signature(
      row(1, 0, {
        status: "Resolved",
        resolvedAt: iso(base + DAY),
        text: "Handpump water pressure is very low near the school gate",
      }),
    );
    const overheadTank = signature(
      row(2, 3, {
        text: "Overhead tank valve setting reduced supply pressure near the market",
      }),
    );
    const breakdown = explainSimilarity(handpump, overheadTank);
    expect(breakdown.score).toBeLessThan(defaults.threshold);
    expect(run([handpump, overheadTank]).echoes).toHaveLength(0);

    const transformer = signature(
      row(3, 0, {
        status: "Resolved",
        resolvedAt: iso(base + DAY),
        department: "Power distribution",
        text: "Transformer spark and voltage outage at the substation",
      }),
    );
    const streetlight = signature(
      row(4, 2, {
        department: "Power distribution",
        text: "Streetlight pole outage along the lane",
      }),
    );
    expect(similarity(transformer, streetlight)).toBeLessThan(defaults.threshold);
    expect(
      classifyRelationship(transformer, streetlight, defaults.threshold, 21),
    ).toBe("Related independent report");
  });

  it("recognizes Hindi, English and Hinglish cross-language pairs with matching concepts", () => {
    const en = signature(closed);
    const hi = signature(
      row(2, 2, { text: "पानी का दबाव कम है", language: "Hindi" }),
    );
    const hinglish = signature(
      row(3, 3, { text: "Subah pressure kam hai tap mein", language: "Hinglish" }),
    );
    expect(similarity(en, hi)).toBeGreaterThanOrEqual(defaults.threshold);
    expect(similarity(en, hinglish)).toBeGreaterThanOrEqual(defaults.threshold);
    expect(classifyDetailed(normalize("Blocked drain and power outage")).ambiguous).toBe(true);
  });

  it("reproduces the source corpus independent of the analysis labels", () => {
    const rows = synthetic();
    expect(rows).toEqual(synthetic());
    expect(rows).not.toEqual(synthetic(22));
    expect(rows).toHaveLength(384);
    expect(Object.keys(rows[0])).not.toContain("issue");
    expect(new Set(rows.map((r) => r.district)).size).toBe(5);
  });

  it("splits episodes at an inactive gap and respects locality", () => {
    const a = run([
      row(1, 0),
      row(2, 1),
      row(3, 35),
      row(4, 36),
      row(5, 37, { locality: "North zone" }),
    ]);
    expect(a.clusters.map((c) => c.rows.length)).toEqual([2, 2]);
  });

  it("derives priority solely from visible component weights and separates causal confidence", () => {
    const data = analyze(synthetic(), END, START);
    for (const c of data.clusters) {
      expect(c.score).toBe(Object.values(c.weights).reduce((a, b) => a + b, 0));
      expect(c.score).toBeLessThanOrEqual(100);
      expect(["Moderate", "Circumstantial", "Low"]).toContain(c.causalConfidence);
    }
    expect(data.clusters[0].trend.emerging).toBe(true);
  });
});

describe("Closure evidence and Resolution Echo", () => {
  it("removes normalized exact and near duplicates from distinct reports", () => {
    const a = run([
      row(1, 0),
      row(2, 0.02, { text: row(1, 0).text + "!" }),
      row(3, 0.04, { text: row(1, 0).text + " again" }),
      row(4, 1),
    ]);
    expect(a.duplicates.map((d) => d.kind)).toEqual(["Exact", "Near"]);
    expect(a.unique).toHaveLength(2);
  });

  it("recognises a cross-language recurrence after closure with explicit reasons", () => {
    const a = run([
      closed,
      row(2, 2, { text: "पानी का दबाव कम है", language: "Hindi" }),
    ]);
    expect(a.echoes[0].prior.id).toBe(closed.id);
    expect(a.echoes[0].days).toBe(1);
    expect(a.echoes[0].reasons.length).toBeGreaterThanOrEqual(3);
  });

  it.each([
    [0.5, 0],
    [1, 0],
    [1.001, 1],
    [22, 1],
    [22.001, 0],
  ])("handles filing on day %s", (day, n) =>
    expect(run([closed, row(2, day)]).echoes).toHaveLength(n),
  );

  it.each([
    { locality: "North zone" },
    { district: "Dewas" },
    { text: "Pipe leak in same zone" },
    { text: "Help desk opening hours" },
    { status: "Reopened", resolvedAt: iso(base + 3 * DAY) },
  ] satisfies Partial<Report>[])("excludes incompatible later cases %o", (p) =>
    expect(run([closed, row(2, 3, p)]).echoes).toHaveLength(0),
  );

  it("cannot anchor a recurrence to a reopened, open, or later-closed case", () => {
    expect(
      run([
        row(1, 0),
        row(2, 1, { status: "Reopened", resolvedAt: iso(base + 2 * DAY) }),
        row(3, 4),
      ]).echoes,
    ).toHaveLength(0);

    // Filed on day 0, closed on day 10 -> report on day 5 cannot echo closure on day 10
    expect(
      run([
        row(1, 0, { status: "Resolved", resolvedAt: iso(base + 10 * DAY) }),
        row(2, 5),
      ]).echoes,
    ).toHaveLength(0);
  });

  it("links once to the nearest preceding closure, regardless of input ordering", () => {
    const second = row(2, 2, {
      status: "Resolved",
      resolvedAt: iso(base + 3 * DAY),
    });
    const a = run([row(3, 4), second, closed]);
    expect(
      a.echoes.filter((e) => e.later.id === "NV-3").map((e) => e.prior.id),
    ).toEqual(["NV-2"]);
  });

  it("applies configured similarity and recurrence windows", () => {
    const rows = [closed, row(2, 10, { text: "Pressure kam hai" })];
    expect(
      analyze(rows, END, START, { ...defaults, threshold: 0.99 }).echoes,
    ).toHaveLength(0);
    expect(
      analyze(rows, END, START, { ...defaults, windowDays: 7 }).echoes,
    ).toHaveLength(0);
  });
});

describe("Pilot measures and verified coordinates", () => {
  it("fires at the first qualifying report with complete comparison weeks", () => {
    const end = 14 * DAY - 1;
    const times = [DAY, 8 * DAY, 9 * DAY, 10 * DAY, 11 * DAY, 12 * DAY];
    expect(trend(times, end, 0)).toMatchObject({
      emerging: true,
      previous: 1,
      recent: 5,
      latency: 3,
    });
    expect(trend(times, end, 2 * DAY).emerging).toBe(false);
  });

  it("rejects a stable weekly series", () =>
    expect(
      trend(
        [1, 2, 3, 4, 8, 9, 10, 11].map((d) => d * DAY),
        14 * DAY,
        0,
      ).emerging,
    ).toBe(false));

  it("reconciles chart totals against deduplicated counts", () => {
    const a = analyze(synthetic(), END, START);
    const bins = weekly(a);
    expect(bins.reduce((v, p) => v + p.reports, 0)).toBe(a.unique.length);
    expect(bins.reduce((v, p) => v + p.echoes, 0)).toBe(a.echoes.length);
    expect(a.records.length).toBe(a.unique.length + a.duplicates.length);
  });

  it("omits weeks outside an imported dataset's observation period", () => {
    expect(weekly(analyze([row(1, 0)], base + DAY, base))).toHaveLength(0);
  });

  it("calculates macro F1 and per-category evaluation metrics without gaming", () => {
    expect(
      evaluate([
        ["low pressure", "Water supply"],
        ["low pressure", "Roads"],
      ]),
    ).toBeCloseTo(1 / 3);
    expect(evaluate([])).toBeNull();
    const detailed = evaluateDetailed(holdout);
    expect(detailed.macroF1).toBeGreaterThan(0.75);
    expect(detailed.macroF1).toBeLessThan(1);
    expect(detailed.perClass.length).toBe(6);
  });

  it("projects verified district coordinates in relative geographic order", () => {
    const [, indoreY] = projectCoordinate(
      DISTRICT_COORDS.Indore.lat,
      DISTRICT_COORDS.Indore.lon,
    );
    const [, gwaliorY] = projectCoordinate(
      DISTRICT_COORDS.Gwalior.lat,
      DISTRICT_COORDS.Gwalior.lon,
    );
    const [indoreX] = projectCoordinate(
      DISTRICT_COORDS.Indore.lat,
      DISTRICT_COORDS.Indore.lon,
    );
    const [bhopalX] = projectCoordinate(
      DISTRICT_COORDS.Bhopal.lat,
      DISTRICT_COORDS.Bhopal.lon,
    );
    // Gwalior is north (smaller SVG Y) of Indore; Bhopal is east (larger SVG X) of Indore
    expect(gwaliorY).toBeLessThan(indoreY);
    expect(bhopalX).toBeGreaterThan(indoreX);
    expect(scaleBarWidth100Km()).toBeGreaterThan(40);
  });

  it("analyzes the 384-report synthetic corpus deterministically within budget", () => {
    const start = performance.now();
    const corpus = synthetic();
    const analyzed = analyze(corpus, END, START);
    const elapsedMs = performance.now() - start;
    expect(analyzed.records).toHaveLength(384);
    expect(analyzed.duplicates).toHaveLength(23);
    expect(analyzed.unique).toHaveLength(361);
    expect(analyzed.clusters).toHaveLength(44);
    expect(analyzed.echoes).toHaveLength(161);
    expect(analyzed.clusters.filter((c) => c.trend.emerging)).toHaveLength(2);
    expect(elapsedMs).toBeLessThan(250);
    console.info(
      `[perf] 384 synthetic reports analyzed in ${elapsedMs.toFixed(2)} ms`,
    );
  });
});
