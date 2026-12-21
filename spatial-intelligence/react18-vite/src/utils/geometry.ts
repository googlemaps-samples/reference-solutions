import type { SensorPoint, ZoneAnalytics } from '../types/gis';

const EARTH_RADIUS_M = 6371008.8;
const DEG_TO_RAD = Math.PI / 180;

/**
 * Ray-casting point-in-ring test using GeoJSON [lng, lat] coordinates.
 */
export function pointInRing(
  lng: number,
  lat: number,
  ring: [number, number][]
): boolean {
  if (ring.length < 3) return false;
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0];
    const yi = ring[i][1];
    const xj = ring[j][0];
    const yj = ring[j][1];

    const intersect =
      yi > lat !== yj > lat &&
      lng < ((xj - xi) * (lat - yi)) / (yj - yi + Number.EPSILON) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

/**
 * Point-in-polygon check supporting outer ring and optional inner hole rings.
 */
export function pointInPolygon(
  lng: number,
  lat: number,
  coordinates: [number, number][][]
): boolean {
  if (!coordinates.length || !pointInRing(lng, lat, coordinates[0])) {
    return false;
  }
  for (let h = 1; h < coordinates.length; h++) {
    if (pointInRing(lng, lat, coordinates[h])) {
      return false;
    }
  }
  return true;
}

/**
 * Computes approximate geodesic polygon area in square kilometers using
 * local equirectangular projection around the polygon's mean latitude.
 */
export function computePolygonAreaKm2(ring: [number, number][]): number {
  if (ring.length < 3) return 0;

  let sumLat = 0;
  for (const [, lat] of ring) {
    sumLat += lat;
  }
  const meanLatRad = (sumLat / ring.length) * DEG_TO_RAD;
  const cosLat = Math.cos(meanLatRad);

  let areaM2 = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const x1 = ring[j][0] * DEG_TO_RAD * EARTH_RADIUS_M * cosLat;
    const y1 = ring[j][1] * DEG_TO_RAD * EARTH_RADIUS_M;
    const x2 = ring[i][0] * DEG_TO_RAD * EARTH_RADIUS_M * cosLat;
    const y2 = ring[i][1] * DEG_TO_RAD * EARTH_RADIUS_M;
    areaM2 += x1 * y2 - x2 * y1;
  }

  return Math.abs(areaM2) / 2 / 1_000_000;
}

export function computePolygonCentroid(ring: [number, number][]): {
  lat: number;
  lng: number;
} {
  if (ring.length === 0) {
    return { lat: 40.73061, lng: -73.98661 };
  }
  // Exclude closing duplicate vertex if present
  const last = ring[ring.length - 1];
  const count =
    ring.length > 1 && last[0] === ring[0][0] && last[1] === ring[0][1]
      ? ring.length - 1
      : ring.length;

  let sumLng = 0;
  let sumLat = 0;
  for (let i = 0; i < count; i++) {
    sumLng += ring[i][0];
    sumLat += ring[i][1];
  }

  return {
    lat: sumLat / count,
    lng: sumLng / count,
  };
}

export function getPolygonBoundsLiteral(ring: [number, number][]): {
  north: number;
  south: number;
  east: number;
  west: number;
} {
  let north = -90;
  let south = 90;
  let east = -180;
  let west = 180;

  for (const [lng, lat] of ring) {
    if (lat > north) north = lat;
    if (lat < south) south = lat;
    if (lng > east) east = lng;
    if (lng < west) west = lng;
  }

  return { north, south, east, west };
}

export function samplePolygonPoints(
  ring: [number, number][],
  maxVertices = 10
): Array<{ lat: number; lng: number; label: string }> {
  if (ring.length === 0) return [];
  const centroid = computePolygonCentroid(ring);
  const points: Array<{ lat: number; lng: number; label: string }> = [
    { lat: centroid.lat, lng: centroid.lng, label: 'Zone Centroid' },
  ];

  const uniqueCount =
    ring.length > 1 &&
    ring[ring.length - 1][0] === ring[0][0] &&
    ring[ring.length - 1][1] === ring[0][1]
      ? ring.length - 1
      : ring.length;

  const step = Math.max(1, Math.floor(uniqueCount / maxVertices));
  for (let i = 0; i < uniqueCount && points.length < maxVertices + 1; i += step) {
    points.push({
      lat: ring[i][1],
      lng: ring[i][0],
      label: `Vertex ${i + 1}`,
    });
  }

  return points;
}

export function computeZoneAnalytics(
  sensors: SensorPoint[],
  scopeType: ZoneAnalytics['scopeType'],
  scopeLabel: string,
  areaKm2: number
): ZoneAnalytics {
  if (sensors.length === 0) {
    return {
      scopeType,
      scopeLabel,
      sensorCount: 0,
      avgLoadPct: 0,
      peakLoadPct: 0,
      totalMw: 0,
      areaKm2,
    };
  }

  let sumLoad = 0;
  let peakLoad = 0;
  let sumKwh = 0;

  for (const s of sensors) {
    sumLoad += s.loadPct;
    if (s.loadPct > peakLoad) peakLoad = s.loadPct;
    sumKwh += s.kwh;
  }

  return {
    scopeType,
    scopeLabel,
    sensorCount: sensors.length,
    avgLoadPct: Number((sumLoad / sensors.length).toFixed(1)),
    peakLoadPct: Number(peakLoad.toFixed(1)),
    totalMw: Number((sumKwh / 1000).toFixed(2)),
    areaKm2: Number(areaKm2.toFixed(2)),
  };
}

export function getCapacityColorHex(capacityPct: number): string {
  if (capacityPct >= 88) return '#ef4444'; // Critical - Crimson
  if (capacityPct >= 75) return '#f97316'; // High - Coral Orange
  if (capacityPct >= 60) return '#eab308'; // Elevated - Amber
  return '#10b981'; // Optimal - Emerald
}

export function getCapacityRgba(
  capacityPct: number,
  alpha = 210
): [number, number, number, number] {
  if (capacityPct >= 88) return [239, 68, 68, alpha];
  if (capacityPct >= 75) return [249, 115, 22, alpha];
  if (capacityPct >= 60) return [234, 179, 8, alpha];
  return [16, 185, 129, alpha];
}
