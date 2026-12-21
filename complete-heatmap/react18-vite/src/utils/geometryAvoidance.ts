import type { FloodHazardZone } from '../types/hazard';

export interface PolygonIntersectionReport {
  intersects: boolean;
  intersectedZoneIds: string[];
  intersectedZoneNames: string[];
}

/**
 * Checks whether a single coordinate falls inside any flood-hazard polygon
 * using google.maps.geometry.poly.containsLocation.
 */
export function findContainingFloodZone(
  point: google.maps.LatLngLiteral,
  zones: FloodHazardZone[],
  polygonLookup: Record<string, google.maps.Polygon>,
): FloodHazardZone | null {
  if (typeof google === 'undefined' || !google.maps?.geometry?.poly) {
    return null;
  }

  const latLng = new google.maps.LatLng(point.lat, point.lng);
  for (const zone of zones) {
    const poly = polygonLookup[zone.id];
    if (poly && google.maps.geometry.poly.containsLocation(latLng, poly)) {
      return zone;
    }
  }
  return null;
}

/**
 * Samples points along a route path (including interpolated midpoints for longer segments)
 * and checks whether the path traverses any active flood-hazard polygon.
 */
export function checkRouteFloodIntersection(
  path: google.maps.LatLngLiteral[],
  zones: FloodHazardZone[],
  polygonLookup: Record<string, google.maps.Polygon>,
): PolygonIntersectionReport {
  if (
    path.length === 0 ||
    typeof google === 'undefined' ||
    !google.maps?.geometry?.poly
  ) {
    return {
      intersects: false,
      intersectedZoneIds: [],
      intersectedZoneNames: [],
    };
  }

  const hitIds = new Set<string>();
  const hitNames: string[] = [];

  const testPoint = (pt: google.maps.LatLngLiteral) => {
    const latLng = new google.maps.LatLng(pt.lat, pt.lng);
    for (const zone of zones) {
      if (hitIds.has(zone.id)) continue;
      const poly = polygonLookup[zone.id];
      if (poly && google.maps.geometry.poly.containsLocation(latLng, poly)) {
        hitIds.add(zone.id);
        hitNames.push(zone.name);
      }
    }
  };

  for (let i = 0; i < path.length; i++) {
    const curr = path[i];
    testPoint(curr);

    if (i < path.length - 1) {
      const next = path[i + 1];
      const dLat = next.lat - curr.lat;
      const dLng = next.lng - curr.lng;
      const approxMeters = Math.hypot(dLat * 111_000, dLng * 100_000);
      if (approxMeters > 110) {
        const subSteps = Math.min(8, Math.ceil(approxMeters / 100));
        for (let s = 1; s < subSteps; s++) {
          const t = s / subSteps;
          testPoint({
            lat: curr.lat + dLat * t,
            lng: curr.lng + dLng * t,
          });
        }
      }
    }
  }

  return {
    intersects: hitIds.size > 0,
    intersectedZoneIds: Array.from(hitIds),
    intersectedZoneNames: hitNames,
  };
}

/**
 * Generates candidate safe bypass via-waypoints outside all flood-hazard polygons
 * so Routes API can route around inundated corridors.
 */
export function generateSafeBypassCandidates(
  origin: google.maps.LatLngLiteral,
  destination: google.maps.LatLngLiteral,
  zones: FloodHazardZone[],
  polygonLookup: Record<string, google.maps.Polygon>,
): google.maps.LatLngLiteral[] {
  // Elevated inland / highway perimeter corridors in Miami outside the coastal & basin polygons
  const fixedCorridors: google.maps.LatLngLiteral[] = [
    { lat: 25.7815, lng: -80.2045 }, // I-95 / NW 7th St overpass corridor
    { lat: 25.7755, lng: -80.2032 }, // West Downtown / River Bridge inland
    { lat: 25.7885, lng: -80.2025 }, // Overtown / NW 14th St corridor
    { lat: 25.7635, lng: -80.2048 }, // Roads / SW 11th St inland corridor
    { lat: 25.7792, lng: -80.2265 }, // NW 20th Ave elevated west corridor
    { lat: 25.7545, lng: -80.2055 }, // Coral Way inland corridor
    { lat: 25.8035, lng: -80.2015 }, // Wynwood / NW 29th St inland
  ];

  // Dynamic perpendicular midpoint offsets relative to origin -> destination
  const midLat = (origin.lat + destination.lat) / 2;
  const midLng = (origin.lng + destination.lng) / 2;
  const dLat = destination.lat - origin.lat;
  const dLng = destination.lng - origin.lng;
  const len = Math.hypot(dLat, dLng) || 0.01;
  const perpLat = -dLng / len;
  const perpLng = dLat / len;

  const dynamicOffsets: google.maps.LatLngLiteral[] = [];
  for (const scale of [0.012, -0.012, 0.022, -0.022]) {
    dynamicOffsets.push({
      lat: midLat + perpLat * scale,
      lng: midLng + perpLng * scale,
    });
  }

  const allCandidates = [...dynamicOffsets, ...fixedCorridors];
  return allCandidates.filter(
    (pt) => findContainingFloodZone(pt, zones, polygonLookup) === null,
  );
}
