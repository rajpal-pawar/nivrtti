export const DISTRICTS = [
  "Indore",
  "Dewas",
  "Ujjain",
  "Bhopal",
  "Gwalior",
] as const;
export type District = (typeof DISTRICTS)[number];
export const SERVICES = [
  "Water supply",
  "Sanitation",
  "Electricity",
  "Roads",
  "Social welfare",
] as const;
export type Service = (typeof SERVICES)[number] | "Unmapped";
export const LOCALITIES = [
  "North zone",
  "Central zone",
  "South zone",
  "East zone",
  "West zone",
] as const;
export const DEPARTMENTS = [
  "Urban water",
  "Municipal sanitation",
  "Power distribution",
  "Public works",
  "Social justice",
] as const;
export const LANGUAGES = ["English", "Hindi", "Hinglish"] as const;
export const STATUSES = ["Open", "Resolved", "Reopened"] as const;
export type Report = {
  id: string;
  text: string;
  district: District;
  locality: (typeof LOCALITIES)[number];
  language: (typeof LANGUAGES)[number];
  department: (typeof DEPARTMENTS)[number];
  status: (typeof STATUSES)[number];
  createdAt: string;
  resolvedAt: string | null;
};
export const DAY = 86_400_000;
export function iso(time: number) {
  return new Date(time).toISOString();
}
export function dateLabel(time: number | string, year = false) {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    ...(year ? { year: "numeric" } : {}),
    timeZone: "UTC",
  }).format(new Date(time));
}
export function percent(n: number, d: number) {
  return d ? Math.round((1000 * n) / d) / 10 + "%" : "Insufficient data";
}
