import { classify, normalize } from "./taxonomy";
import type { Report } from "./model";
export function signature(record: Report) {
  const normalized = normalize(record.text);
  const issue = classify(normalized);
  return {
    ...record,
    normalized,
    issue,
    tokens: new Set(normalized.split(" ")),
    time: Date.parse(record.createdAt),
    closure: record.resolvedAt ? Date.parse(record.resolvedAt) : null,
  };
}
export type Signature = ReturnType<typeof signature>;
export function lexical(a: Signature, b: Signature) {
  let common = 0;
  for (const word of a.tokens) if (b.tokens.has(word)) common++;
  return common / (a.tokens.size + b.tokens.size - common || 1);
}
export function similarity(a: Signature, b: Signature) {
  if (!a.issue || a.issue.key !== b.issue?.key) return 0;
  return 0.72 + 0.28 * lexical(a, b);
}
