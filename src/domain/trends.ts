import { DAY } from "./model";
// Compare equal seven-day intervals. The alert fires at the first report crossing both gates.
export function trend(times: number[], end: number, coverageStart: number) {
  const start = end - 7 * DAY;
  const previous = times.filter(
    (t) => t > start - 7 * DAY && t <= start,
  ).length;
  const recent = times
    .filter((t) => t > start && t <= end)
    .sort((a, b) => a - b);
  const threshold = Math.max(4, 2 * previous, previous + 3);
  const emerging =
    coverageStart <= start - 7 * DAY + 1 && recent.length >= threshold;
  return {
    previous,
    recent: recent.length,
    emerging,
    latency: emerging ? (recent[threshold - 1] - recent[0]) / DAY : null,
  };
}
