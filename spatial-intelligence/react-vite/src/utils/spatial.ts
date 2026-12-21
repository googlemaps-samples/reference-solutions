import type { DistrictProperties, SensorPoint } from '../types/spatial';

const EARTH_RADIUS_METERS = 6_371_008.8;

function toRadians(deg: number): number {
  return (deg * Math.PI) / 180;
}

/**
 * Ray-casting point-in-ring test on [lng, lat] GeoJSON coordinates.
 */
export function isPointInRing(
  lng: number,
  lat: number,
  ring: readonly number[][],
): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0];
    const yi = ring[i][1];
    const xj = ring[j][0];
    const yj = ring[j][1];

    const intersects =
      yi > lat !== yj > lat &&
      lng < ((xj - xi) * (lat - yi)) / (yj - yi || 1e-12) + xi;
    if (intersects) {
      inside = !inside;
    }
  }
  return inside;
}

/**
 * Checks whether [lng, lat] falls inside a GeoJSON Polygon coordinate array (outer ring + optional holes).
 */
export function isPointInPolygon(
  lng: number,
  lat: number,
  coordinates: readonly number[][][],
): boolean {
  if (coordinates.length === 0) return false;
  if (!isPointInRing(lng, lat, coordinates[0])) return false;
  for (let h = 1; h < coordinates.length; h++) {
    if (isPointInRing(lng, lat, coordinates[h])) {
      return false;
    }
  }
  return true;
}

/**
 * Computes spherical ring area in square meters using the shoelace spherical excess approximation.
 */
export function computeRingAreaSqMeters(ring: readonly number[][]): number {
  if (ring.length < 3) return 0;
  let total = 0;
  for (let i = 0; i < ring.length; i++) {
    const p1 = ring[i];
    const p2 = ring[(i + 1) % ring.length];
    const lon1 = toRadians(p1[0]);
    const lat1 = toRadians(p1[1]);
    const lon2 = toRadians(p2[0]);
    const lat2 = toRadians(p2[1]);
    total += (lon2 - lon1) * (2 + Math.sin(lat1) + Math.sin(lat2));
  }
  return Math.abs((total * EARTH_RADIUS_METERS * EARTH_RADIUS_METERS) / 2);
}

/**
 * Computes polygon area in square meters (outer ring minus holes).
 */
export function computePolygonAreaSqMeters(
  coordinates: readonly number[][][],
): number {
  if (coordinates.length === 0) return 0;
  let area = computeRingAreaSqMeters(coordinates[0]);
  for (let i = 1; i < coordinates.length; i++) {
    area = Math.max(0, area - computeRingAreaSqMeters(coordinates[i]));
  }
  return area;
}

/**
 * Computes an approximate centroid for a GeoJSON Polygon outer ring.
 */
export function computePolygonCentroid(
  coordinates: readonly number[][][],
): google.maps.LatLngLiteral {
  const ring = coordinates[0];
  if (!ring || ring.length === 0) {
    return { lat: 40.73061, lng: -73.98661 };
  }
  const count =
    ring.length > 1 &&
    ring[0][0] === ring[ring.length - 1][0] &&
    ring[0][1] === ring[ring.length - 1][1]
      ? ring.length - 1
      : ring.length;

  let sumLat = 0;
  let sumLng = 0;
  for (let i = 0; i < count; i++) {
    sumLng += ring[i][0];
    sumLat += ring[i][1];
  }
  return {
    lat: sumLat / count,
    lng: sumLng / count,
  };
}

/**
 * Builds evenly spaced sample coordinates along a polygon perimeter plus its centroid
 * for Elevation API profiling.
 */
export function samplePolygonElevationPoints(
  coordinates: readonly number[][][],
  maxSamples = 14,
): google.maps.LatLngLiteral[] {
  const ring = coordinates[0] ?? [];
  if (ring.length === 0) {
    return [{ lat: 40.73061, lng: -73.98661 }];
  }
  const uniqueVerts =
    ring.length > 1 &&
    ring[0][0] === ring[ring.length - 1][0] &&
    ring[0][1] === ring[ring.length - 1][1]
      ? ring.slice(0, -1)
      : ring;

  const samples: google.maps.LatLngLiteral[] = [];
  const step = Math.max(1, Math.floor(uniqueVerts.length / (maxSamples - 1)));
  for (let i = 0; i < uniqueVerts.length && samples.length < maxSamples - 1; i += step) {
    samples.push({ lat: uniqueVerts[i][1], lng: uniqueVerts[i][0] });
  }
  samples.push(computePolygonCentroid(coordinates));
  return samples;
}

/**
 * Computes a LatLngBoundsLiteral from a GeoJSON polygon coordinate array.
 */
export function computeBoundsLiteral(
  coordinates: readonly number[][][],
): google.maps.LatLngBoundsLiteral {
  const ring = coordinates[0] ?? [];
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

export function formatArea(sqMeters: number): string {
  if (sqMeters <= 0) return '0.00 km²';
  if (sqMeters >= 100_000) {
    return `${(sqMeters / 1_000_000).toFixed(2)} km²`;
  }
  return `${Math.round(sqMeters).toLocaleString()} m²`;
}

export function getCapacityColorHex(capacityPct: number): string {
  if (capacityPct >= 82) return '#ef4444';
  if (capacityPct >= 65) return '#f59e0b';
  return '#10b981';
}

export function getCapacityColorRgba(
  loadPct: number,
  alpha = 215,
): [number, number, number, number] {
  if (loadPct >= 82) return [239, 68, 68, alpha];
  if (loadPct >= 65) return [245, 158, 11, alpha];
  return [16, 185, 129, alpha];
}

export function getDistrictStatus(
  capacityPct: number,
): DistrictProperties['status'] {
  if (capacityPct >= 82) return 'Critical';
  if (capacityPct >= 65) return 'Elevated';
  return 'Optimal';
}

export function summarizeSensors(points: readonly SensorPoint[]) {
  if (points.length === 0) {
    return {
      sensorCount: 0,
      avgLoadPct: 0,
      peakLoadPct: 0,
      criticalCount: 0,
      totalPowerMw: 0,
    };
  }
  let sumLoad = 0;
  let peakLoad = 0;
  let criticalCount = 0;
  let totalKw = 0;

  for (const pt of points) {
    sumLoad += pt.loadPct;
    if (pt.loadPct > peakLoad) peakLoad = pt.loadPct;
    if (pt.loadPct >= 82) criticalCount += 1;
    totalKw += pt.powerKw;
  }

  return {
    sensorCount: points.length,
    avgLoadPct: sumLoad / points.length,
    peakLoadPct: peakLoad,
    criticalCount,
    totalPowerMw: totalKw / 1000,
  };
}

/**
 * Checks WebGL2 availability before constructing deck.gl GoogleMapsOverlay so
 * headless Chromium environments without GPU emit zero console errors.
 */
export function isWebGL2Available(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return false;
  }
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    return (
      gl !== null &&
      typeof WebGL2RenderingContext !== 'undefined' &&
      gl instanceof WebGL2RenderingContext
    );
  } catch {
    return false;
  }
}
