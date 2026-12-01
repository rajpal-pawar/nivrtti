import { DAY, type Service, SERVICES } from "./model";
import type { Analysis } from "./clusters";
import { classify, normalize } from "./taxonomy";
export function weekly(data: Analysis, count = 12) {
  return Array.from({ length: count }, (_, i) => {
    const end = data.end - (count - 1 - i) * 7 * DAY;
    const within = (t: number) => t > end - 7 * DAY && t <= end;
    return {
      start: end - 7 * DAY + 1,
      reports: data.unique.filter((r) => within(r.time)).length,
      echoes: data.echoes.filter((e) => within(e.later.time)).length,
    };
  }).filter((week) => week.start >= data.start);
}
export function evaluate(fixtures: ReadonlyArray<readonly [string, Service]>) {
  const predictions = fixtures.map(([text, actual]) => ({
    actual,
    predicted: classify(normalize(text))?.service ?? "Unmapped",
  }));
  const scores = [...SERVICES, "Unmapped"]
    .map((label) => {
      const tp = predictions.filter(
        (p) => p.predicted === label && p.actual === label,
      ).length;
      const fp = predictions.filter(
        (p) => p.predicted === label && p.actual !== label,
      ).length;
      const fn = predictions.filter(
        (p) => p.predicted !== label && p.actual === label,
      ).length;
      return 2 * tp + fp + fn ? (2 * tp) / (2 * tp + fp + fn) : null;
    })
    .filter((x) => x !== null);
  return scores.length
    ? scores.reduce((a, b) => a + b, 0) / scores.length
    : null;
}
