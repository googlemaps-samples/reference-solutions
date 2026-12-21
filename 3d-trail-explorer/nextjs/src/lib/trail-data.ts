import type {
  ChapterStop,
  ElevationSample,
  LatLngAltitudePoint,
  LatLngPoint,
  TrailMetrics,
} from '@/types/trail';

export const ATTRIBUTION_IDS: string[] = ['gmp_git_agentsamples_v1.0.0'];

export const SEED_SEARCH_QUERY = 'Emerald Bay State Park, Lake Tahoe';

export const INITIAL_MAP_CENTER: LatLngAltitudePoint = {
  lat: 38.9542,
  lng: -120.1103,
  altitude: 1920,
};

export const INITIAL_CAMERA_VIEW = {
  range: 3600,
  tilt: 64,
  heading: 38,
} as const;

/**
 * 3D trail polyline coordinates tracing the Emerald Bay, Eagle Falls,
 * Rubicon Ridge, Eagle Point Overlook, and upper Sierra ridge loop.
 * Uses RELATIVE_TO_GROUND altitude (24m) with extrusion for 3D visibility.
 */
export const TRAIL_PATH: LatLngAltitudePoint[] = [
  { lat: 38.9488, lng: -120.1165, altitude: 24 },
  { lat: 38.9504, lng: -120.1149, altitude: 24 },
  { lat: 38.9519, lng: -120.1135, altitude: 24 },
  { lat: 38.9533, lng: -120.1118, altitude: 24 },
  { lat: 38.9545, lng: -120.1101, altitude: 24 },
  { lat: 38.956, lng: -120.1078, altitude: 24 },
  { lat: 38.9574, lng: -120.105, altitude: 24 },
  { lat: 38.9587, lng: -120.1021, altitude: 24 },
  { lat: 38.9598, lng: -120.099, altitude: 24 },
  { lat: 38.9605, lng: -120.0955, altitude: 24 },
  { lat: 38.9592, lng: -120.0936, altitude: 24 },
  { lat: 38.9562, lng: -120.0928, altitude: 24 },
  { lat: 38.9539, lng: -120.0958, altitude: 24 },
  { lat: 38.9522, lng: -120.1005, altitude: 24 },
  { lat: 38.9509, lng: -120.106, altitude: 24 },
  { lat: 38.9496, lng: -120.1118, altitude: 24 },
  { lat: 38.9475, lng: -120.1195, altitude: 24 },
];

export const TRAIL_SAMPLING_PATH: LatLngPoint[] = TRAIL_PATH.map(
  ({ lat, lng }) => ({ lat, lng })
);

export const CHAPTER_STOPS: ChapterStop[] = [
  {
    id: 'overview',
    testId: 'chapter-btn-overview',
    glyphText: '1',
    shortLabel: '1. Emerald Bay',
    title: '1. Emerald Bay Overview',
    terrainZone: 'Glacial Inlet & Fannette Island',
    summary:
      'High-altitude establishing orbit across Emerald Bay, framing the entire red alpine trail corridor from granite ridge to lakefront.',
    markerPosition: { lat: 38.9542, lng: -120.1103, altitude: 32 },
    camera: {
      center: { lat: 38.9542, lng: -120.1103, altitude: 1920 },
      range: 3600,
      tilt: 64,
      heading: 38,
      durationMillis: 1800,
    },
  },
  {
    id: 'trailhead',
    testId: 'chapter-btn-trailhead',
    glyphText: '2',
    shortLabel: '2. Eagle Falls',
    title: '2. Eagle Falls Trailhead',
    terrainZone: 'Granite Cascade & Switchbacks',
    summary:
      'Steep Sierra granite canyon where Eagle Creek cascades toward the bay and the Desolation Wilderness corridor begins.',
    markerPosition: { lat: 38.9519, lng: -120.1135, altitude: 32 },
    camera: {
      center: { lat: 38.9519, lng: -120.1135, altitude: 1985 },
      range: 880,
      tilt: 68,
      heading: 52,
      durationMillis: 1800,
    },
  },
  {
    id: 'ridge',
    testId: 'chapter-btn-ridge',
    glyphText: '3',
    shortLabel: '3. Rubicon Ridge',
    title: '3. Rubicon Ridge',
    terrainZone: 'North Shore Forested Traverse',
    summary:
      'Contoured pine-lined bench above Emerald Bay’s northern shoreline offering sweeping sightlines across deep turquoise coves.',
    markerPosition: { lat: 38.9605, lng: -120.0955, altitude: 32 },
    camera: {
      center: { lat: 38.9605, lng: -120.0955, altitude: 1965 },
      range: 1120,
      tilt: 70,
      heading: 330,
      durationMillis: 1800,
    },
  },
  {
    id: 'overlook',
    testId: 'chapter-btn-overlook',
    glyphText: '4',
    shortLabel: '4. Eagle Point',
    title: '4. Eagle Point Overlook',
    terrainZone: 'Southern Headland Promontory',
    summary:
      'Exposed headland jutting into the channel where Emerald Bay meets the open expanse of Lake Tahoe.',
    markerPosition: { lat: 38.9562, lng: -120.0928, altitude: 32 },
    camera: {
      center: { lat: 38.9562, lng: -120.0928, altitude: 1925 },
      range: 960,
      tilt: 66,
      heading: 265,
      durationMillis: 1800,
    },
  },
  {
    id: 'summit',
    testId: 'chapter-btn-summit',
    glyphText: '5',
    shortLabel: '5. Tahoe Summit',
    title: '5. Tahoe Summit Panorama',
    terrainZone: 'High Sierra Crest Ridge',
    summary:
      'Commanding upper-ridge vantage overlooking the entire Emerald Bay basin, Fannette Island, and the distant Carson Range.',
    markerPosition: { lat: 38.9475, lng: -120.1195, altitude: 32 },
    camera: {
      center: { lat: 38.9475, lng: -120.1195, altitude: 2240 },
      range: 2350,
      tilt: 74,
      heading: 45,
      durationMillis: 2000,
    },
  },
];

const EARTH_RADIUS_METERS = 6_371_000;

export function haversineDistanceMeters(a: LatLngPoint, b: LatLngPoint): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);

  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const h =
    sinDLat * sinDLat +
    Math.cos(lat1) * Math.cos(lat2) * sinDLng * sinDLng;
  return 2 * EARTH_RADIUS_METERS * Math.asin(Math.min(1, Math.sqrt(h)));
}

export interface RawElevationPoint {
  elevation: number;
  location: { lat: number; lng: number };
  resolution?: number | null;
}

export function buildElevationProfile(rawResults: RawElevationPoint[]): {
  samples: ElevationSample[];
  metrics: TrailMetrics;
} {
  const samples: ElevationSample[] = [];
  let cumulativeDistance = 0;
  let minElevation = Number.POSITIVE_INFINITY;
  let maxElevation = Number.NEGATIVE_INFINITY;
  let totalAscent = 0;
  let totalDescent = 0;

  for (let i = 0; i < rawResults.length; i++) {
    const point = rawResults[i];
    if (i > 0) {
      const prev = rawResults[i - 1];
      cumulativeDistance += haversineDistanceMeters(prev.location, point.location);
      const delta = point.elevation - prev.elevation;
      if (delta > 0) {
        totalAscent += delta;
      } else {
        totalDescent += Math.abs(delta);
      }
    }

    if (point.elevation < minElevation) minElevation = point.elevation;
    if (point.elevation > maxElevation) maxElevation = point.elevation;

    samples.push({
      index: i,
      lat: point.location.lat,
      lng: point.location.lng,
      elevationMeters: point.elevation,
      resolutionMeters:
        typeof point.resolution === 'number' ? point.resolution : null,
      distanceMeters: cumulativeDistance,
    });
  }

  return {
    samples,
    metrics: {
      totalDistanceMeters: cumulativeDistance,
      minElevationMeters: Number.isFinite(minElevation) ? minElevation : 0,
      maxElevationMeters: Number.isFinite(maxElevation) ? maxElevation : 0,
      totalAscentMeters: totalAscent,
      totalDescentMeters: totalDescent,
      sampleCount: samples.length,
    },
  };
}
