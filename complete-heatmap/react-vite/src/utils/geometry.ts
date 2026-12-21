import type { FloodZone, LatLngPoint } from '../types/hazard';

export interface FloodPolygonEntry {
  zone: FloodZone;
  polygon: google.maps.Polygon;
}

/**
 * Checks whether a single coordinate falls inside any active flood-hazard polygon
 * using Google Maps Geometry Library `poly.containsLocation`.
 */
export function findContainingFloodZone(
  point: LatLngPoint,
  polyLib: typeof google.maps.geometry.poly,
  entries: FloodPolygonEntry[],
): FloodZone | null {
  for (const entry of entries) {
    if (polyLib.containsLocation(point, entry.polygon)) {
      return entry.zone;
    }
  }
  return null;
}

/**
 * Samples points along a route polyline (including intermediate sub-points on long segments)
 * and detects every flood-hazard zone polygon intersected by the route.
 */
export function detectRouteFloodIntersections(
  path: LatLngPoint[],
  polyLib: typeof google.maps.geometry.poly,
  entries: FloodPolygonEntry[],
): string[] {
  if (path.length === 0 || entries.length === 0) return [];

  const intersectedNames = new Set<string>();

  for (let i = 0; i < path.length; i += 1) {
    const a = path[i];
    for (const entry of entries) {
      if (polyLib.containsLocation(a, entry.polygon)) {
        intersectedNames.add(entry.zone.name);
      }
    }

    if (i < path.length - 1) {
      const b = path[i + 1];
      const dLat = b.lat - a.lat;
      const dLng = b.lng - a.lng;
      const approxMeters = Math.hypot(dLat * 111_000, dLng * 99_500);
      const steps = Math.min(20, Math.max(1, Math.ceil(approxMeters / 60)));

      for (let s = 1; s < steps; s += 1) {
        const t = s / steps;
        const sample: LatLngPoint = {
          lat: a.lat + dLat * t,
          lng: a.lng + dLng * t,
        };
        for (const entry of entries) {
          if (polyLib.containsLocation(sample, entry.polygon)) {
            intersectedNames.add(entry.zone.name);
          }
        }
      }
    }
  }

  return Array.from(intersectedNames);
}

/**
 * Generates candidate perimeter bypass waypoints just outside intersected flood-hazard polygons.
 * Every candidate is verified to lie OUTSIDE all active flood polygons before being returned.
 */
export function generateSafePerimeterCandidates(
  origin: LatLngPoint,
  destination: LatLngPoint,
  intersectedZoneNames: string[],
  polyLib: typeof google.maps.geometry.poly,
  entries: FloodPolygonEntry[],
): LatLngPoint[] {
  const intersectedEntries = entries.filter((e) => intersectedZoneNames.includes(e.zone.name));
  if (intersectedEntries.length === 0) return [];

  const rawCandidates: LatLngPoint[] = [];
  const bufferLat = 0.0042; // ~465m safety margin outside polygon perimeter
  const bufferLng = 0.0048;

  for (const entry of intersectedEntries) {
    const pts = entry.zone.paths;
    let minLat = Infinity;
    let maxLat = -Infinity;
    let minLng = Infinity;
    let maxLng = -Infinity;

    for (const p of pts) {
      if (p.lat < minLat) minLat = p.lat;
      if (p.lat > maxLat) maxLat = p.lat;
      if (p.lng < minLng) minLng = p.lng;
      if (p.lng > maxLng) maxLng = p.lng;
    }

    const midLat = (minLat + maxLat) / 2;
    const midLng = (minLng + maxLng) / 2;

    // 8-point perimeter ring around the bounding box of the hazard polygon
    rawCandidates.push(
      { lat: midLat, lng: minLng - bufferLng }, // West bypass (inland Miami)
      { lat: maxLat + bufferLat, lng: minLng - bufferLng * 0.7 }, // NW corner
      { lat: minLat - bufferLat, lng: minLng - bufferLng * 0.7 }, // SW corner
      { lat: maxLat + bufferLat, lng: midLng }, // North edge
      { lat: minLat - bufferLat, lng: midLng }, // South edge
      { lat: midLat, lng: maxLng + bufferLng }, // East edge
      { lat: maxLat + bufferLat, lng: maxLng + bufferLng * 0.7 }, // NE corner
      { lat: minLat - bufferLat, lng: maxLng + bufferLng * 0.7 }, // SE corner
    );
  }

  // Filter strictly to points outside ALL flood polygons
  const safeCandidates = rawCandidates.filter(
    (candidate) => !entries.some((entry) => polyLib.containsLocation(candidate, entry.polygon)),
  );

  // Rank candidates by minimal estimated triangular detour distance (origin -> candidate -> destination)
  const approxDist = (p1: LatLngPoint, p2: LatLngPoint) =>
    Math.hypot((p1.lat - p2.lat) * 111_000, (p1.lng - p2.lng) * 99_500);

  return safeCandidates.sort(
    (a, b) =>
      approxDist(origin, a) +
      approxDist(a, destination) -
      (approxDist(origin, b) + approxDist(b, destination)),
  );
}

export function formatDistance(meters: number): string {
  if (!Number.isFinite(meters) || meters <= 0) return '—';
  if (meters < 1000) return `${Math.round(meters)} m`;
  const km = meters / 1000;
  const miles = meters / 1609.344;
  return `${km.toFixed(1)} km (${miles.toFixed(1)} mi)`;
}

export function formatDuration(durationMillis: number): string {
  if (!Number.isFinite(durationMillis) || durationMillis <= 0) return '—';
  const totalMin = Math.max(1, Math.round(durationMillis / 60000));
  if (totalMin < 60) return `${totalMin} min`;
  const hrs = Math.floor(totalMin / 60);
  const mins = totalMin % 60;
  return `${hrs}h ${mins}m`;
}
