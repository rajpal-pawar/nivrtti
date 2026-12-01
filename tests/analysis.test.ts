import { describe, expect, it } from "vitest";
import { analyze } from "../src/domain/clusters";
import { defaults } from "../src/domain/echo";
import { classify, normalize } from "../src/domain/taxonomy";
import { DAY, iso, type Report } from "../src/domain/model";
import { evaluate, weekly } from "../src/domain/metrics";
import { trend } from "../src/domain/trends";
import { END, START, synthetic } from "../src/data/synthetic";
import { holdout } from "../src/data/evaluation";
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
describe("Grievance DNA", () => {
  it.each([
    ["There is a PIPE LEAK near the bridge", "leak"],
    ["बिजली कट गई है", "power"],
    ["Subah pressure kam tha", "pressure"],
    ["Help desk kab khulta hai", undefined],
    ["Blocked drain and power outage", undefined],
  ])("maps %s", (text, key) =>
    expect(classify(normalize(text!))?.key).toBe(key),
  );
  it("retains Hindi vowel marks", () =>
    expect(normalize(" पेंशन! ")).toBe("पेंशन"));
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
  it("derives priority solely from visible component weights", () => {
    const data = analyze(synthetic(), END, START);
    for (const c of data.clusters) {
      expect(c.score).toBe(Object.values(c.weights).reduce((a, b) => a + b, 0));
      expect(c.score).toBeLessThanOrEqual(100);
    }
    expect(data.clusters[0].trend.emerging).toBe(true);
  });
});
describe("Closure evidence", () => {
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
  it("recognises a cross-language recurrence after closure", () => {
    const a = run([
      closed,
      row(2, 2, { text: "पानी का दबाव कम है", language: "Hindi" }),
    ]);
    expect(a.echoes[0].prior.id).toBe(closed.id);
    expect(a.echoes[0].days).toBe(1);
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
  it("cannot anchor a recurrence to a reopened or still-open case", () => {
    expect(
      run([
        row(1, 0),
        row(2, 1, { status: "Reopened", resolvedAt: iso(base + 2 * DAY) }),
        row(3, 4),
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
describe("Pilot measures", () => {
  it("fires at the first qualifying report with complete comparison weeks", () => {
    const end = 14 * DAY - 1,
      times = [DAY, 8 * DAY, 9 * DAY, 10 * DAY, 11 * DAY, 12 * DAY];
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
    const a = analyze(synthetic(), END, START),
      bins = weekly(a);
    expect(bins.reduce((v, p) => v + p.reports, 0)).toBe(a.unique.length);
    expect(bins.reduce((v, p) => v + p.echoes, 0)).toBe(a.echoes.length);
    expect(a.records.length).toBe(a.unique.length + a.duplicates.length);
  });
  it("omits weeks outside an imported dataset’s observation period", () => {
    expect(weekly(analyze([row(1, 0)], base + DAY, base))).toHaveLength(0);
  });
  it("calculates macro F1 with false positives and false negatives", () => {
    expect(
      evaluate([
        ["low pressure", "Water supply"],
        ["low pressure", "Roads"],
      ]),
    ).toBeCloseTo(1 / 3);
    expect(evaluate([])).toBeNull();
    expect(evaluate(holdout)).toBeGreaterThan(0.8);
    expect(evaluate(holdout)).toBeLessThan(1);
  });
});
