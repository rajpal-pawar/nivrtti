import { DISTRICTS, percent, type District } from "../domain/model";
import type { Analysis } from "../domain/clusters";
const points: Record<District, [number, number]> = {
  Indore: [92, 175],
  Dewas: [185, 160],
  Ujjain: [105, 105],
  Bhopal: [305, 135],
  Gwalior: [280, 42],
};
export function Geography({ data }: { data: Analysis }) {
  const rows = DISTRICTS.map((d) => ({
    name: d,
    reports: data.unique.filter((r) => r.district === d).length,
    echoes: data.echoes.filter((e) => e.later.district === d).length,
    clusters: data.clusters.filter((c) => c.district === d).length,
  }))
    .filter((r) => r.reports)
    .sort((a, b) => b.echoes - a.echoes);
  return (
    <section className="panel">
      <div className="section-head">
        <div>
          <div className="eyebrow">Madhya Pradesh · District level</div>
          <h2>Recurrence hotspots</h2>
        </div>
      </div>
      <div className="map-wrap">
        <svg
          viewBox="0 0 420 215"
          role="img"
          aria-label="Schematic of reporting districts. Circle size indicates echo count. Values follow in the table."
        >
          <defs>
            <pattern
              id="grid"
              width="16"
              height="16"
              patternUnits="userSpaceOnUse"
            >
              <circle cx="1" cy="1" r="1" fill="#c6c9be" />
            </pattern>
          </defs>
          <rect width="420" height="215" fill="url(#grid)" />
          {rows.map((r) => {
            const [x, y] = points[r.name];
            return (
              <g key={r.name}>
                <circle
                  cx={x}
                  cy={y}
                  r={4 + Math.sqrt(r.echoes) * 2.6}
                  fill="#625b9c"
                  fillOpacity=".26"
                  stroke="#655c9e"
                />
                <circle cx={x} cy={y} r="3" fill="#383768" />
                <text x={x + 10} y={y - 8}>
                  {r.name}
                </text>
              </g>
            );
          })}
        </svg>
        <p>
          Schematic locations · Aggregated districts · Larger circles indicate
          more echoes.
        </p>
      </div>
      <div className="scroll">
        <table>
          <thead>
            <tr>
              <th>District</th>
              <th>Distinct reports</th>
              <th>Clusters</th>
              <th>Echoes</th>
              <th>Repeat rate</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.name}>
                <th>{r.name}</th>
                <td>{r.reports}</td>
                <td>{r.clusters}</td>
                <td>{r.echoes}</td>
                <td>{percent(r.echoes, r.reports)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
