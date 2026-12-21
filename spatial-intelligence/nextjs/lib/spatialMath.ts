import type { DistrictFeature, SensorPoint, ZoneMetrics } from './types';

const EARTH_RADIUS_KM = 6371.0088;
const DEG_TO_RAD = Math.PI / 180;

export function isPointInRing(lng: number, lat: number, ring: number[][]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0];
    const yi = ring[i][1];
    const xj = ring[j][0];
    const yj = ring[j][1];
    const intersect =
      yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function isPointInPolygon(lng: number, lat: number, coordinates: number[][][]): boolean {
  if (!coordinates.length || !isPointInRing(lng, lat, coordinates[0])) {
    return false;
  }
  for (let i = 1; i < coordinates.length; i += 1) {
    if (isPointInRing(lng, lat, coordinates[i])) {
      return false;
    }
  }
  return true;
}

/**
 * Computes geodesic polygon area in square kilometers using the spherical
 * excess approximation on WGS84 mean radius.
 */
export function computePolygonAreaKm2(ring: number[][]): number {
  if (ring.length < 3) return 0;
  let total = 0;
  const len = ring.length;
  for (let i = 0; i < len; i += 1) {
    const [lng1, lat1] = ring[i];
    const [lng2, lat2] = ring[(i + 1) % len];
    const lon1 = lng1 * DEG_TO_RAD;
    const lon2 = lng2 * DEG_TO_RAD;
    const phi1 = lat1 * DEG_TO_RAD;
    const phi2 = lat2 * DEG_TO_RAD;
    total += (lon2 - lon1) * (2 + Math.sin(phi1) + Math.sin(phi2));
  }
  return Math.abs((total * EARTH_RADIUS_KM * EARTH_RADIUS_KM) / 2);
}

export function computePolygonCentroid(ring: number[][]): { lat: number; lng: number } {
  if (ring.length === 0) return { lat: 40.73061, lng: -73.98661 };
  const uniqueCount =
    ring.length > 1 &&
    ring[0][0] === ring[ring.length - 1][0] &&
    ring[0][1] === ring[ring.length - 1][1]
      ? ring.length - 1
      : ring.length;

  let sumLng = 0;
  let sumLat = 0;
  for (let i = 0; i < uniqueCount; i += 1) {
    sumLng += ring[i][0];
    sumLat += ring[i][1];
  }
  return {
    lat: sumLat / uniqueCount,
    lng: sumLng / uniqueCount,
  };
}

/**
 * Extracts up to 16 evenly spaced boundary points plus the polygon centroid
 * for Elevation API sampling.
 */
export function samplePolygonElevationLocations(
  ring: number[][],
): Array<{ lat: number; lng: number }> {
  if (ring.length === 0) return [];
  const centroid = computePolygonCentroid(ring);
  const maxVertices = 15;
  const step = Math.max(1, Math.floor(ring.length / maxVertices));
  const points: Array<{ lat: number; lng: number }> = [centroid];
  for (let i = 0; i < ring.length && points.length < 16; i += step) {
    points.push({ lat: ring[i][1], lng: ring[i][0] });
  }
  return points;
}

export function filterSensorsInPolygons(
  sensors: SensorPoint[],
  polygons: number[][][][],
): SensorPoint[] {
  if (polygons.length === 0) return [];
  return sensors.filter((s) => polygons.some((poly) => isPointInPolygon(s.lng, s.lat, poly)));
}

export function computeZoneMetrics(
  filteredSensors: SensorPoint[],
  scopeType: 'citywide' | 'district' | 'custom',
  scopeLabel: string,
  areaKm2: number,
): ZoneMetrics {
  const count = filteredSensors.length;
  if (count === 0) {
    return {
      scopeType,
      scopeLabel,
      sensorCount: 0,
      avgCapacityLoad: 0,
      peakCapacityLoad: 0,
      highLoadCount: 0,
      areaKm2,
      totalThroughputMw: 0,
    };
  }

  let sumLoad = 0;
  let peak = 0;
  let highCount = 0;
  let sumKw = 0;
  for (const s of filteredSensors) {
    sumLoad += s.capacityLoad;
    if (s.capacityLoad > peak) peak = s.capacityLoad;
    if (s.capacityLoad >= 80) highCount += 1;
    sumKw += s.throughputKw;
  }

  return {
    scopeType,
    scopeLabel,
    sensorCount: count,
    avgCapacityLoad: Number((sumLoad / count).toFixed(1)),
    peakCapacityLoad: peak,
    highLoadCount: highCount,
    areaKm2: Number(areaKm2.toFixed(2)),
    totalThroughputMw: Number((sumKw / 1000).toFixed(1)),
  };
}

export function getDistrictBoundsLiteral(feature: DistrictFeature): google.maps.LatLngBoundsLiteral {
  const ring = feature.geometry.coordinates[0];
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

export function isWebGL2Supported(): boolean {
  if (typeof document === 'undefined') return false;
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
