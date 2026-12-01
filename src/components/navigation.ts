import {
  Activity,
  BookOpenCheck,
  Fingerprint,
  LayoutDashboard,
  MapPinned,
  ScanSearch,
  ShieldCheck,
} from "lucide-react";
export const navigation = [
  { id: "briefing", title: "Prevention briefing", icon: LayoutDashboard },
  { id: "explorer", title: "Grievance explorer", icon: ScanSearch },
  { id: "dna", title: "Grievance DNA", icon: Fingerprint },
  { id: "echo", title: "Resolution Echo", icon: Activity },
  { id: "geography", title: "Geographic intelligence", icon: MapPinned },
  { id: "ledger", title: "Prevention ledger", icon: BookOpenCheck },
  { id: "trust", title: "Impact and trust", icon: ShieldCheck },
] as const;
export type View = (typeof navigation)[number]["id"];
export function go(view: View, cluster?: string) {
  window.location.hash = view + (cluster ? "/" + cluster : "");
}
export function getRoute() {
  return window.location.hash.slice(1);
}
export function listen(fn: () => void) {
  window.addEventListener("hashchange", fn);
  return () => window.removeEventListener("hashchange", fn);
}
