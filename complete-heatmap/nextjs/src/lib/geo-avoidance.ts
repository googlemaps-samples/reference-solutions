import type { FloodZonePolygon, LatLngPoint } from '@/types/hazard';

export function haversineMeters(a: LatLngPoint, b: LatLngPoint): number {
  const R = 6371000;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat +
    Math.cos((a.lat * Math.PI) / 180) *
      Math.cos((b.lat * Math.PI) / 180) *
      sinLng *
      sinLng;
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

/**
 * Pure TypeScript ray-casting point-in-polygon fallback used alongside
 * google.maps.geometry.poly.containsLocation for candidate waypoint generation.
 */
export function isPointInPolygonRing(point: LatLngPoint, ring: LatLngPoint[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i].lng;
    const yi = ring[i].lat;
    const xj = ring[j].lng;
    const yj = ring[j].lat;
    const intersect =
      yi > point.lat !== yj > point.lat &&
      point.lng < ((xj - xi) * (point.lat - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function findContainingZone(
  point: LatLngPoint,
  zones: FloodZonePolygon[],
  polyLib?: typeof google.maps.geometry.poly | null,
  polygonMap?: Map<string, google.maps.Polygon> | null,
): FloodZonePolygon | null {
  for (const zone of zones) {
    if (polyLib && polygonMap) {
      const gPoly = polygonMap.get(zone.id);
      if (gPoly && polyLib.containsLocation(point, gPoly)) {
        return zone;
      }
    } else if (isPointInPolygonRing(point, zone.paths)) {
      return zone;
    }
  }
  return null;
}

/**
 * Densify a decoded polyline path so segments longer than ~80m are sampled
 * for accurate polygon intersection detection.
 */
export function samplePolylinePoints(path: LatLngPoint[], maxStepMeters = 80): LatLngPoint[] {
  if (path.length <= 1) return path;
  const sampled: LatLngPoint[] = [path[0]];
  for (let i = 1; i < path.length; i++) {
    const prev = path[i - 1];
    const curr = path[i];
    const dist = haversineMeters(prev, curr);
    if (dist > maxStepMeters) {
      const steps = Math.min(Math.ceil(dist / maxStepMeters), 25);
      for (let s = 1; s < steps; s++) {
        const t = s / steps;
        sampled.push({
          lat: prev.lat + (curr.lat - prev.lat) * t,
          lng: prev.lng + (curr.lng - prev.lng) * t,
        });
      }
    }
    sampled.push(curr);
  }
  return sampled;
}

export function detectIntersectedZones(
  path: LatLngPoint[],
  zones: FloodZonePolygon[],
  polyLib?: typeof google.maps.geometry.poly | null,
  polygonMap?: Map<string, google.maps.Polygon> | null,
): FloodZonePolygon[] {
  const sampled = samplePolylinePoints(path, 75);
  const hitIds = new Set<string>();
  const hits: FloodZonePolygon[] = [];

  for (const pt of sampled) {
    for (const zone of zones) {
      if (hitIds.has(zone.id)) continue;
      const isInside =
        polyLib && polygonMap && polygonMap.get(zone.id)
          ? polyLib.containsLocation(pt, polygonMap.get(zone.id)!)
          : isPointInPolygonRing(pt, zone.paths);
      if (isInside) {
        hitIds.add(zone.id);
        hits.push(zone);
      }
    }
  }

  return hits;
}

/**
 * Generates candidate safe perimeter via-waypoints outside all flood zones
 * to route cleanly around an intersected polygon.
 */
export function buildBypassWaypointCandidates(
  origin: LatLngPoint,
  destination: LatLngPoint,
  intersectedZones: FloodZonePolygon[],
  allZones: FloodZonePolygon[],
  polyLib?: typeof google.maps.geometry.poly | null,
  polygonMap?: Map<string, google.maps.Polygon> | null,
): LatLngPoint[][] {
  if (intersectedZones.length === 0) return [];

  const primary = intersectedZones[0];
  let minLat = Infinity;
  let maxLat = -Infinity;
  let minLng = Infinity;
  let maxLng = -Infinity;

  for (const p of primary.paths) {
    if (p.lat < minLat) minLat = p.lat;
    if (p.lat > maxLat) maxLat = p.lat;
    if (p.lng < minLng) minLng = p.lng;
    if (p.lng > maxLng) maxLng = p.lng;
  }

  const margin = 0.0042; // ~450m safe perimeter buffer around flood zone
  const midLat = (minLat + maxLat) / 2;
  const midLng = (minLng + maxLng) / 2;

  const rawPoints: LatLngPoint[] = [
    { lat: maxLat + margin, lng: minLng - margin }, // NW corner
    { lat: minLat - margin, lng: minLng - margin }, // SW corner
    { lat: maxLat + margin, lng: midLng }, // North flank
    { lat: minLat - margin, lng: midLng }, // South flank
    { lat: midLat, lng: minLng - margin }, // West flank
    { lat: maxLat + margin, lng: maxLng + margin }, // NE corner
    { lat: minLat - margin, lng: maxLng + margin }, // SE corner
  ];

  // Filter strictly to points outside ALL active flood-hazard zones
  const safePoints = rawPoints.filter(
    (pt) => !findContainingZone(pt, allZones, polyLib, polygonMap),
  );

  // Rank single via-waypoints by minimal total detour length (origin -> wp -> dest)
  const rankedSingle = [...safePoints].sort((a, b) => {
    const costA = haversineMeters(origin, a) + haversineMeters(a, destination);
    const costB = haversineMeters(origin, b) + haversineMeters(b, destination);
    return costA - costB;
  });

  const candidates: LatLngPoint[][] = rankedSingle.slice(0, 4).map((pt) => [pt]);

  // Also add 2-waypoint west-flank and north/south-flank perimeter pairs as fallbacks
  const nw = safePoints.find((p) => p.lat > maxLat && p.lng < minLng);
  const sw = safePoints.find((p) => p.lat < minLat && p.lng < minLng);
  if (nw && sw) {
    if (origin.lat >= destination.lat) {
      candidates.push([nw, sw]);
    } else {
      candidates.push([sw, nw]);
    }
  }

  return candidates;
}

export function formatDistanceLabel(meters: number): string {
  if (!Number.isFinite(meters) || meters <= 0) return '0 m';
  const km = meters / 1000;
  const mi = meters / 1609.344;
  return `${km.toFixed(1)} km (${mi.toFixed(1)} mi)`;
}

export function parseDurationSeconds(durationStr: string | undefined): number {
  if (!durationStr) return 0;
  const match = /^(\d+(?:\.\d+)?)s$/.exec(durationStr.trim());
  return match ? Math.round(Number(match[1])) : 0;
}

export function formatDurationLabel(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '< 1 min';
  const mins = Math.round(seconds / 60);
  if (mins < 60) return `${Math.max(1, mins)} min`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem > 0 ? `${hrs} hr ${rem} min` : `${hrs} hr`;
}
