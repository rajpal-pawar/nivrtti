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

export type ClassEvaluation = {
  label: Service;
  support: number;
  tp: number;
  fp: number;
  fn: number;
  precision: number;
  recall: number;
  f1: number;
};

export type DetailedEvaluation = {
  macroF1: number | null;
  macroPrecision: number | null;
  macroRecall: number | null;
  total: number;
  correct: number;
  perClass: ClassEvaluation[];
};

export function evaluateDetailed(
  fixtures: ReadonlyArray<readonly [string, Service]>,
): DetailedEvaluation {
  if (!fixtures.length) {
    return {
      macroF1: null,
      macroPrecision: null,
      macroRecall: null,
      total: 0,
      correct: 0,
      perClass: [],
    };
  }
  const predictions = fixtures.map(([text, actual]) => ({
    actual,
    predicted: classify(normalize(text))?.service ?? "Unmapped",
  }));
  const labels: readonly Service[] = [...SERVICES, "Unmapped"];
  const perClass: ClassEvaluation[] = [];

  for (const label of labels) {
    const tp = predictions.filter(
      (p) => p.predicted === label && p.actual === label,
    ).length;
    const fp = predictions.filter(
      (p) => p.predicted === label && p.actual !== label,
    ).length;
    const fn = predictions.filter(
      (p) => p.predicted !== label && p.actual === label,
    ).length;
    const support = tp + fn;
    if (support === 0 && fp === 0) continue;
    const precision = tp + fp ? tp / (tp + fp) : 0;
    const recall = tp + fn ? tp / (tp + fn) : 0;
    const f1 = 2 * tp + fp + fn ? (2 * tp) / (2 * tp + fp + fn) : 0;
    perClass.push({ label, support, tp, fp, fn, precision, recall, f1 });
  }

  const avg = (values: number[]) =>
    values.length ? values.reduce((a, b) => a + b, 0) / values.length : null;

  return {
    macroF1: avg(perClass.map((c) => c.f1)),
    macroPrecision: avg(perClass.map((c) => c.precision)),
    macroRecall: avg(perClass.map((c) => c.recall)),
    total: predictions.length,
    correct: predictions.filter((p) => p.actual === p.predicted).length,
    perClass,
  };
}

export function evaluate(fixtures: ReadonlyArray<readonly [string, Service]>) {
  return evaluateDetailed(fixtures).macroF1;
}
