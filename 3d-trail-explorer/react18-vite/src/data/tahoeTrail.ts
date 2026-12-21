import type {
  CameraTarget,
  ElevationSample,
  TrailChapter,
  TrailMetrics
} from '../types/trail';

export const INTERNAL_USAGE_ATTRIBUTION_ID = 'gmp_git_agentsamples_v1.0.0';

export const SEED_SEARCH_QUERY = 'Emerald Bay State Park, Lake Tahoe';

export const LAKE_TAHOE_BOUNDS: google.maps.LatLngBoundsLiteral = {
  south: 38.78,
  west: -120.24,
  north: 39.26,
  east: -119.88
};

export const INITIAL_CAMERA: CameraTarget = {
  center: {
    lat: 38.9542,
    lng: -120.1103,
    altitude: 1960
  },
  tilt: 66,
  heading: 62,
  range: 3600,
  altitudeMode: 'ABSOLUTE'
};

export const TRAIL_WAYPOINTS: Array<{ lat: number; lng: number }> = [
  { lat: 38.9516, lng: -120.1142 },
  { lat: 38.9523, lng: -120.1116 },
  { lat: 38.9533, lng: -120.1074 },
  { lat: 38.9554, lng: -120.1048 },
  { lat: 38.9574, lng: -120.1012 },
  { lat: 38.9588, lng: -120.0972 },
  { lat: 38.9596, lng: -120.0928 },
  { lat: 38.9581, lng: -120.0882 },
  { lat: 38.9548, lng: -120.0846 },
  { lat: 38.9506, lng: -120.0834 },
  { lat: 38.9482, lng: -120.0875 },
  { lat: 38.9472, lng: -120.0938 },
  { lat: 38.9476, lng: -120.1005 },
  { lat: 38.9488, lng: -120.1068 },
  { lat: 38.9462, lng: -120.1112 },
  { lat: 38.9428, lng: -120.1135 }
];

export const TRAIL_3D_PATH: Array<google.maps.LatLngAltitudeLiteral> =
  TRAIL_WAYPOINTS.map((point) => ({
    lat: point.lat,
    lng: point.lng,
    altitude: 16
  }));

export const TRAIL_CHAPTERS: TrailChapter[] = [
  {
    id: 'overview',
    stepNumber: 1,
    buttonTestId: 'chapter-btn-overview',
    label: '1. Emerald Bay Overview',
    shortTitle: 'Emerald Bay Overview',
    badge: 'Bay Vista',
    description:
      'Sweeping aerial perspective across Emerald Bay, Fannette Island, and the granite Sierra amphitheater framing Lake Tahoe.',
    placeQuery: 'Emerald Bay State Park, Lake Tahoe',
    markerPosition: { lat: 38.9533, lng: -120.1074, altitude: 24 },
    pinGlyph: '1',
    pinColor: '#ef4444',
    camera: {
      center: { lat: 38.9542, lng: -120.1015, altitude: 30 },
      tilt: 66,
      heading: 62,
      range: 3400,
      altitudeMode: 'RELATIVE_TO_GROUND'
    }
  },
  {
    id: 'trailhead',
    stepNumber: 2,
    buttonTestId: 'chapter-btn-trailhead',
    label: '2. Eagle Falls Trailhead',
    shortTitle: 'Eagle Falls Trailhead',
    badge: 'Trailhead',
    description:
      'Granite canyon entry near Eagle Falls where the alpine route drops toward Vikingsholm cove and the north shoreline.',
    placeQuery: 'Eagle Falls Trailhead, South Lake Tahoe, CA',
    markerPosition: { lat: 38.9516, lng: -120.1142, altitude: 24 },
    pinGlyph: '2',
    pinColor: '#f97316',
    camera: {
      center: { lat: 38.9516, lng: -120.1142, altitude: 25 },
      tilt: 71,
      heading: 82,
      range: 1150,
      altitudeMode: 'RELATIVE_TO_GROUND'
    }
  },
  {
    id: 'ridge',
    stepNumber: 3,
    buttonTestId: 'chapter-btn-ridge',
    label: '3. Rubicon Ridge',
    shortTitle: 'Rubicon Ridge',
    badge: 'Ridge Crest',
    description:
      'High-traverse granite shelf perched above turquoise coves along the northern shoulder of Emerald Bay.',
    placeQuery: 'Rubicon Trail, Emerald Bay State Park, CA',
    markerPosition: { lat: 38.9596, lng: -120.0928, altitude: 24 },
    pinGlyph: '3',
    pinColor: '#eab308',
    camera: {
      center: { lat: 38.9592, lng: -120.0932, altitude: 30 },
      tilt: 73,
      heading: 158,
      range: 1350,
      altitudeMode: 'RELATIVE_TO_GROUND'
    }
  },
  {
    id: 'overlook',
    stepNumber: 4,
    buttonTestId: 'chapter-btn-overlook',
    label: '4. Eagle Point Overlook',
    shortTitle: 'Eagle Point Overlook',
    badge: 'Peninsula',
    description:
      'Dramatic peninsula guarding the mouth of Emerald Bay with unobstructed sightlines into deep Lake Tahoe.',
    placeQuery: 'Eagle Point, Emerald Bay State Park, CA',
    markerPosition: { lat: 38.9506, lng: -120.0834, altitude: 24 },
    pinGlyph: '4',
    pinColor: '#38bdf8',
    camera: {
      center: { lat: 38.9506, lng: -120.0834, altitude: 20 },
      tilt: 69,
      heading: 268,
      range: 1450,
      altitudeMode: 'RELATIVE_TO_GROUND'
    }
  },
  {
    id: 'summit',
    stepNumber: 5,
    buttonTestId: 'chapter-btn-summit',
    label: '5. Tahoe Summit Panorama',
    shortTitle: 'Tahoe Summit Panorama',
    badge: 'High Peak',
    description:
      'High alpine ridge above Inspiration Point crowning the traverse with panoramic views over the entire Desolation ridge line.',
    placeQuery: 'Inspiration Point Vista, Emerald Bay, CA',
    markerPosition: { lat: 38.9428, lng: -120.1135, altitude: 24 },
    pinGlyph: '5',
    pinColor: '#a855f7',
    camera: {
      center: { lat: 38.9438, lng: -120.1122, altitude: 35 },
      tilt: 74,
      heading: 28,
      range: 2100,
      altitudeMode: 'RELATIVE_TO_GROUND'
    }
  }
];

const EARTH_RADIUS_METERS = 6371000;

function toRadians(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function haversineMeters(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number }
): number {
  const dLat = toRadians(b.lat - a.lat);
  const dLng = toRadians(b.lng - a.lng);
  const lat1 = toRadians(a.lat);
  const lat2 = toRadians(b.lat);

  const sinHalfLat = Math.sin(dLat / 2);
  const sinHalfLng = Math.sin(dLng / 2);
  const h =
    sinHalfLat * sinHalfLat +
    Math.cos(lat1) * Math.cos(lat2) * sinHalfLng * sinHalfLng;
  return 2 * EARTH_RADIUS_METERS * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function computePolylineDistanceMeters(
  path: Array<{ lat: number; lng: number }>
): number {
  let total = 0;
  for (let i = 1; i < path.length; i += 1) {
    total += haversineMeters(path[i - 1], path[i]);
  }
  return total;
}

export function computeTrailMetrics(
  samples: ElevationSample[],
  path: Array<{ lat: number; lng: number }>
): TrailMetrics {
  const totalDistanceMeters = computePolylineDistanceMeters(path);
  if (samples.length === 0) {
    return {
      totalDistanceMeters,
      minElevationMeters: 0,
      maxElevationMeters: 0,
      totalAscentMeters: 0,
      totalDescentMeters: 0
    };
  }

  let minElevationMeters = samples[0].elevationMeters;
  let maxElevationMeters = samples[0].elevationMeters;
  let totalAscentMeters = 0;
  let totalDescentMeters = 0;

  for (let i = 0; i < samples.length; i += 1) {
    const elev = samples[i].elevationMeters;
    if (elev < minElevationMeters) minElevationMeters = elev;
    if (elev > maxElevationMeters) maxElevationMeters = elev;
    if (i > 0) {
      const delta = elev - samples[i - 1].elevationMeters;
      if (delta > 0) {
        totalAscentMeters += delta;
      } else {
        totalDescentMeters += Math.abs(delta);
      }
    }
  }

  return {
    totalDistanceMeters,
    minElevationMeters,
    maxElevationMeters,
    totalAscentMeters,
    totalDescentMeters
  };
}

export function metersToFeet(meters: number): number {
  return meters * 3.28084;
}

export function metersToMiles(meters: number): number {
  return meters * 0.000621371;
}
