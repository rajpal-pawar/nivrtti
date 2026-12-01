import { useState } from "react";
import {
  DISTRICT_COORDS,
  MAP_BOUNDS,
  projectCoordinate,
  scaleBarWidth100Km,
} from "../domain/geography";
import { DISTRICTS, percent, type District } from "../domain/model";
import type { Analysis } from "../domain/clusters";
import { go } from "./navigation";

const LABEL_OFFSETS: Record<District, { dx: number; dy: number; anchor: "start" | "end" }> = {
  Indore: { dx: -20, dy: 24, anchor: "end" },
  Dewas: { dx: 20, dy: 8, anchor: "start" },
  Ujjain: { dx: -18, dy: -16, anchor: "end" },
  Bhopal: { dx: 20, dy: 5, anchor: "start" },
  Gwalior: { dx: 20, dy: 5, anchor: "start" },
};

export function Geography({
  data,
  activeDistrict,
  onFilterDistrict,
}: {
  data: Analysis;
  activeDistrict: string;
  onFilterDistrict: (d: string) => void;
}) {
  const rows = DISTRICTS.map((d) => {
    const reports = data.unique.filter((r) => r.district === d).length;
    const echoes = data.echoes.filter((e) => e.later.district === d).length;
    const districtClusters = data.clusters.filter((c) => c.district === d);
    const emerging = districtClusters.filter((c) => c.trend.emerging).length;
    return {
      name: d,
      geo: DISTRICT_COORDS[d],
      reports,
      echoes,
      clusters: districtClusters.length,
      emerging,
      topClusters: districtClusters.slice(0, 3),
    };
  })
    .filter((r) => r.reports > 0)
    .sort((a, b) => b.echoes - a.echoes);

  const [selectedName, setSelectedName] = useState<District>(
    (rows[0]?.name ?? "Indore") as District,
  );
  const selected = rows.find((r) => r.name === selectedName) ?? rows[0];
  const scaleWidth = scaleBarWidth100Km();
  const lats = [23, 24, 25, 26];
  const lons = [76, 77, 78];

  return (
    <section className="panel">
      <div className="section-head">
        <div>
          <h2>Recurrence hotspots across pilot districts</h2>
          <p className="section-sub">
            Verified WGS84 district-center coordinates with aggregated
            recurrence indicators
          </p>
        </div>
        {activeDistrict && (
          <button
            className="secondary"
            onClick={() => onFilterDistrict("")}
          >
            Show all 5 districts
          </button>
        )}
      </div>

      <div className="geo-grid">
        <div className="map-wrap">
          <svg
            viewBox={`0 0 ${MAP_BOUNDS.width} ${MAP_BOUNDS.height}`}
            role="img"
            aria-label="Calibrated district coordinate map of Indore, Dewas, Ujjain, Bhopal and Gwalior. Select a district in the controls or table below."
          >
            {lats.map((lat) => {
              const [, y] = projectCoordinate(lat, MAP_BOUNDS.minLon);
              return (
                <g key={lat}>
                  <line
                    x1={28}
                    x2={MAP_BOUNDS.width - 14}
                    y1={y}
                    y2={y}
                    stroke="#e5e8df"
                    strokeDasharray="3 4"
                  />
                  <text x={8} y={y + 4}>
                    {lat}°N
                  </text>
                </g>
              );
            })}
            {lons.map((lon) => {
              const [x] = projectCoordinate(MAP_BOUNDS.minLat, lon);
              return (
                <g key={lon}>
                  <line
                    x1={x}
                    x2={x}
                    y1={16}
                    y2={MAP_BOUNDS.height - 26}
                    stroke="#e5e8df"
                    strokeDasharray="3 4"
                  />
                  <text x={x} y={MAP_BOUNDS.height - 10} textAnchor="middle">
                    {lon}°E
                  </text>
                </g>
              );
            })}

            {/* 100 km reference scale bar */}
            <g transform={`translate(${MAP_BOUNDS.width - 36 - scaleWidth}, ${MAP_BOUNDS.height - 34})`}>
              <line
                x1={0}
                y1={0}
                x2={scaleWidth}
                y2={0}
                stroke="#4b5256"
                strokeWidth="2"
              />
              <line x1={0} y1={-4} x2={0} y2={4} stroke="#4b5256" strokeWidth="1.5" />
              <line
                x1={scaleWidth}
                y1={-4}
                x2={scaleWidth}
                y2={4}
                stroke="#4b5256"
                strokeWidth="1.5"
              />
              <text x={scaleWidth / 2} y={-7} textAnchor="middle">
                100 km
              </text>
            </g>

            {rows.map((r) => {
              const [x, y] = projectCoordinate(r.geo.lat, r.geo.lon);
              const radius = 5 + Math.sqrt(r.echoes) * 1.9;
              const isSelected = selected?.name === r.name;
              const offset = LABEL_OFFSETS[r.name];
              return (
                <g
                  key={r.name}
                  className="map-node"
                  role="button"
                  tabIndex={0}
                  aria-label={`${r.name}: ${r.echoes} echoes, ${r.reports} distinct reports`}
                  aria-pressed={isSelected}
                  onClick={() => setSelectedName(r.name)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setSelectedName(r.name);
                    }
                  }}
                >
                  <circle
                    cx={x}
                    cy={y}
                    r={radius}
                    fill={r.emerging ? "#8f2424" : "#2d3466"}
                    fillOpacity={isSelected ? 0.28 : 0.16}
                    stroke={isSelected ? "#171a1c" : r.emerging ? "#8f2424" : "#2d3466"}
                    strokeWidth={isSelected ? 2 : 1.25}
                  />
                  <circle
                    cx={x}
                    cy={y}
                    r={3.5}
                    fill={r.emerging ? "#8f2424" : "#2d3466"}
                  />
                  <text
                    x={x + offset.dx}
                    y={y + offset.dy}
                    textAnchor={offset.anchor}
                    style={{
                      fontWeight: isSelected ? 700 : 600,
                      fill: "#171a1c",
                    }}
                  >
                    {r.name} ({r.echoes})
                  </text>
                </g>
              );
            })}
          </svg>
          <p className="map-caption">
            Verified WGS84 district-center coordinates (GeoNames / Survey
            reference, calibrated cos 24.2°N projection). Administrative polygons
            omitted rather than approximated; bubble radius scales with echo
            count; red marker indicates an emerging alert.
          </p>
        </div>

        <div className="geo-detail">
          {selected ? (
            <>
              <div className="spot-top">
                <div>
                  <h3>{selected.name}</h3>
                  <small>
                    {selected.geo.division} · {selected.geo.lat.toFixed(4)}° N,{" "}
                    {selected.geo.lon.toFixed(4)}° E
                  </small>
                </div>
                <span className="pill indigo">
                  {percent(selected.echoes, selected.reports)} repeat rate
                </span>
              </div>

              <div className="spot-facts">
                <div>
                  <small>Distinct reports</small>
                  <strong className="tabular">{selected.reports}</strong>
                </div>
                <div>
                  <small>Resolution echoes</small>
                  <strong className="tabular">{selected.echoes}</strong>
                </div>
                <div>
                  <small>Recurring clusters</small>
                  <strong className="tabular">{selected.clusters}</strong>
                </div>
                <div>
                  <small>Emerging alerts</small>
                  <strong className="tabular">{selected.emerging}</strong>
                </div>
              </div>

              <div>
                <small style={{ marginBottom: "0.4rem", fontWeight: 600 }}>
                  Top recurring clusters in {selected.name}
                </small>
                {selected.topClusters.length ? (
                  <div className="stack">
                    {selected.topClusters.map((c) => (
                      <button
                        key={c.id}
                        className="secondary"
                        style={{ justifyContent: "space-between", width: "100%" }}
                        onClick={() => go("dna", c.id)}
                      >
                        <span>
                          {c.issue.title} · {c.locality}
                        </span>
                        <span className="mono">{c.echoes.length} echoes</span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <small>No multi-report clusters in this district.</small>
                )}
              </div>

              <button
                className="primary"
                onClick={() =>
                  onFilterDistrict(
                    activeDistrict === selected.name ? "" : selected.name,
                  )
                }
              >
                {activeDistrict === selected.name
                  ? `Clear ${selected.name} filter`
                  : `Scope workspace to ${selected.name}`}
              </button>
            </>
          ) : (
            <p className="empty">No district records in current filter.</p>
          )}
        </div>
      </div>

      <div className="scroll">
        <table>
          <thead>
            <tr>
              <th>District</th>
              <th>Coordinates (WGS84)</th>
              <th>Distinct reports</th>
              <th>Clusters</th>
              <th>Echoes</th>
              <th>Repeat rate</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.name}>
                <th>{r.name}</th>
                <td className="mono">
                  {r.geo.lat.toFixed(4)}°N, {r.geo.lon.toFixed(4)}°E
                </td>
                <td>{r.reports}</td>
                <td>{r.clusters}</td>
                <td>{r.echoes}</td>
                <td>{percent(r.echoes, r.reports)}</td>
                <td>
                  <button
                    className="text-button"
                    onClick={() => setSelectedName(r.name)}
                  >
                    Inspect
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
