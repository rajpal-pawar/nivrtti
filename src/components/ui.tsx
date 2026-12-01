import {
  Activity,
  Construction,
  Droplets,
  HandCoins,
  Trash2,
  Zap,
  type LucideIcon,
} from "lucide-react";
import type { Service } from "../domain/model";
import type { Cluster } from "../domain/clusters";
import { go } from "./navigation";
export const serviceIcons: Record<Service, LucideIcon> = {
  "Water supply": Droplets,
  Sanitation: Trash2,
  Electricity: Zap,
  Roads: Construction,
  "Social welfare": HandCoins,
  Unmapped: Activity,
};
export function ServiceIcon({ service }: { service: Service }) {
  const Icon = serviceIcons[service];
  return (
    <span className={"service-icon " + service.toLowerCase().split(" ")[0]}>
      <Icon size={19} aria-hidden />
    </span>
  );
}
export function ClusterTable({ clusters }: { clusters: Cluster[] }) {
  if (!clusters.length)
    return (
      <p className="empty">No recurring patterns meet the current criteria.</p>
    );
  return (
    <div className="scroll">
      <table>
        <thead>
          <tr>
            <th>Issue pattern</th>
            <th>District</th>
            <th>Reports</th>
            <th>Echoes</th>
            <th>Priority</th>
          </tr>
        </thead>
        <tbody>
          {clusters.map((c) => (
            <tr key={c.id}>
              <td>
                <button className="cell-link" onClick={() => go("dna", c.id)}>
                  <ServiceIcon service={c.issue.service} />
                  <span>
                    <strong>{c.issue.title}</strong>
                    <small>
                      {c.issue.service} · {c.locality}
                    </small>
                  </span>
                </button>
              </td>
              <td>{c.district}</td>
              <td>{c.rows.length}</td>
              <td>{c.echoes.length}</td>
              <td>
                <span
                  className={"pill " + (c.score >= 65 ? "amber" : "neutral")}
                >
                  {c.score} / 100
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
export function Metric({
  label,
  value,
  detail,
  icon: Icon,
  tone = "",
}: {
  label: string;
  value: string | number;
  detail: string;
  icon: LucideIcon;
  tone?: string;
}) {
  return (
    <div className="metric">
      <div className="metric-label">
        <span>{label}</span>
        <span className={"metric-icon " + tone}>
          <Icon aria-hidden size={17} />
        </span>
      </div>
      <strong
        className={value === "Insufficient data" ? "insufficient" : undefined}
      >
        {value}
      </strong>
      <small>{detail}</small>
    </div>
  );
}
