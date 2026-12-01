import type { District } from "./model";

export type DistrictGeo = {
  district: District;
  division: string;
  lat: number;
  lon: number;
  source: string;
};

/**
 * Verified district headquarters / center coordinates (WGS84 decimal degrees).
 * We plot verified district centroids on a calibrated projection rather than
 * fabricating administrative boundary polygons.
 */
export const DISTRICT_COORDS: Record<District, DistrictGeo> = {
  Indore: {
    district: "Indore",
    division: "Indore division",
    lat: 22.7196,
    lon: 75.8577,
    source: "Survey / GeoNames reference (22.7196° N, 75.8577° E)",
  },
  Dewas: {
    district: "Dewas",
    division: "Ujjain division",
    lat: 22.9659,
    lon: 76.0553,
    source: "Survey / GeoNames reference (22.9659° N, 76.0553° E)",
  },
  Ujjain: {
    district: "Ujjain",
    division: "Ujjain division",
    lat: 23.1824,
    lon: 75.7764,
    source: "Survey / GeoNames reference (23.1824° N, 75.7764° E)",
  },
  Bhopal: {
    district: "Bhopal",
    division: "Bhopal division",
    lat: 23.2547,
    lon: 77.4029,
    source: "Survey / GeoNames reference (23.2547° N, 77.4029° E)",
  },
  Gwalior: {
    district: "Gwalior",
    division: "Gwalior division",
    lat: 26.2298,
    lon: 78.1734,
    source: "Survey / GeoNames reference (26.2298° N, 78.1734° E)",
  },
};

export const MAP_BOUNDS = {
  minLat: 22.25,
  maxLat: 26.75,
  minLon: 75.15,
  maxLon: 78.85,
  width: 560,
  height: 360,
  padX: 52,
  padY: 32,
} as const;

const COS_REF = Math.cos((24.2 * Math.PI) / 180);

export function projectCoordinate(lat: number, lon: number): [number, number] {
  const usableW = MAP_BOUNDS.width - MAP_BOUNDS.padX * 2;
  const usableH = MAP_BOUNDS.height - MAP_BOUNDS.padY * 2;
  const lonSpan = (MAP_BOUNDS.maxLon - MAP_BOUNDS.minLon) * COS_REF;
  const latSpan = MAP_BOUNDS.maxLat - MAP_BOUNDS.minLat;
  const scale = Math.min(usableW / lonSpan, usableH / latSpan);

  const mapW = lonSpan * scale;
  const mapH = latSpan * scale;
  const offsetX = (MAP_BOUNDS.width - mapW) / 2;
  const offsetY = (MAP_BOUNDS.height - mapH) / 2;

  const x = offsetX + (lon - MAP_BOUNDS.minLon) * COS_REF * scale;
  const y = offsetY + (MAP_BOUNDS.maxLat - lat) * scale;
  return [Number(x.toFixed(1)), Number(y.toFixed(1))];
}

/**
 * Pixel width representing 100 km at the reference latitude (24.2° N).
 */
export function scaleBarWidth100Km(): number {
  const usableW = MAP_BOUNDS.width - MAP_BOUNDS.padX * 2;
  const usableH = MAP_BOUNDS.height - MAP_BOUNDS.padY * 2;
  const lonSpan = (MAP_BOUNDS.maxLon - MAP_BOUNDS.minLon) * COS_REF;
  const latSpan = MAP_BOUNDS.maxLat - MAP_BOUNDS.minLat;
  const scale = Math.min(usableW / lonSpan, usableH / latSpan);
  // 1 degree latitude ≈ 111.19 km
  return Number(((100 / 111.19) * scale).toFixed(1));
}
