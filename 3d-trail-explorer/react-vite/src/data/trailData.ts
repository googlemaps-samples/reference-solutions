export interface TrailCoordinate {
  lat: number;
  lng: number;
  altitude?: number;
}

export interface TourChapter {
  id: 'overview' | 'trailhead' | 'ridge' | 'overlook' | 'summit';
  testId:
    | 'chapter-btn-overview'
    | 'chapter-btn-trailhead'
    | 'chapter-btn-ridge'
    | 'chapter-btn-overlook'
    | 'chapter-btn-summit';
  chapterNumber: number;
  title: string;
  shortLabel: string;
  subtitle: string;
  placeQuery: string;
  markerPosition: google.maps.LatLngAltitudeLiteral;
  camera: {
    center: google.maps.LatLngAltitudeLiteral;
    heading: number;
    tilt: number;
    range: number;
  };
}

export interface ElevationSamplePoint {
  index: number;
  lat: number;
  lng: number;
  elevationMeters: number;
  distanceKm: number;
}

export interface TrailMetrics {
  totalDistanceKm: number;
  minElevationM: number;
  maxElevationM: number;
  totalAscentM: number;
  totalDescentM: number;
}

export interface ActiveLocationDetails {
  source: 'chapter' | 'search';
  title: string;
  subtitle?: string;
  placeId?: string;
  displayName?: string;
  formattedAddress?: string;
  rating?: number | null;
  userRatingCount?: number | null;
  googleMapsUri?: string | null;
  elevationMeters?: number | null;
  lat: number;
  lng: number;
}

// Mandatory Google Maps Platform attribution ID (module-level constant to avoid re-renders)
export const ATTRIBUTION_IDS: string[] = ['gmp_git_agentsamples_v1.0.0'];

// Required Google Maps JS libraries loaded upfront via <MapsLibraryLoader>
export const REQUIRED_LIBRARIES: Array<'maps3d' | 'marker' | 'places' | 'elevation'> = [
  'maps3d',
  'marker',
  'places',
  'elevation',
];

export const SEED_SEARCH_QUERY = 'Emerald Bay State Park, Lake Tahoe';

// Lake Tahoe water surface is ~1,897m above sea level; altitude keeps camera range above terrain
export const INITIAL_MAP_CENTER: google.maps.LatLngAltitudeLiteral = {
  lat: 38.9542,
  lng: -120.1055,
  altitude: 1900,
};

export const INITIAL_CAMERA_VIEW = {
  center: INITIAL_MAP_CENTER,
  heading: 315,
  tilt: 62,
  range: 3800,
} as const;

export const TAHOE_LOCATION_BIAS: google.maps.LatLngBoundsLiteral = {
  north: 39.32,
  south: 38.82,
  east: -119.88,
  west: -120.28,
};

/**
 * Scenic Emerald Bay -> Eagle Falls -> Rubicon Ridge -> Eagle Point -> Summit loop coordinates.
 * Polyline points use RELATIVE_TO_GROUND with altitude 14m + extruded: true for high-contrast 3D visibility.
 */
export const TRAIL_WAYPOINTS: ReadonlyArray<google.maps.LatLngLiteral> = [
  { lat: 38.9522, lng: -120.1128 }, // Eagle Falls Trailhead
  { lat: 38.9533, lng: -120.1112 },
  { lat: 38.9546, lng: -120.1095 },
  { lat: 38.9561, lng: -120.1086 },
  { lat: 38.9578, lng: -120.1079 }, // Vikingsholm Cove rim
  { lat: 38.9596, lng: -120.1061 },
  { lat: 38.9612, lng: -120.1038 },
  { lat: 38.9625, lng: -120.1012 }, // Rubicon Ridge
  { lat: 38.9634, lng: -120.0978 },
  { lat: 38.9631, lng: -120.0942 },
  { lat: 38.9615, lng: -120.0908 },
  { lat: 38.9588, lng: -120.0882 }, // Eagle Point Overlook
  { lat: 38.9562, lng: -120.0905 },
  { lat: 38.9537, lng: -120.0942 },
  { lat: 38.9514, lng: -120.0985 },
  { lat: 38.9496, lng: -120.1036 },
  { lat: 38.9478, lng: -120.1089 },
  { lat: 38.9461, lng: -120.1142 },
  { lat: 38.9445, lng: -120.1185 }, // Tahoe Summit Panorama
  { lat: 38.9474, lng: -120.1172 },
  { lat: 38.9501, lng: -120.1151 },
  { lat: 38.9522, lng: -120.1128 }, // Return to Eagle Falls Trailhead
];

export const TRAIL_POLYLINE_PATH: google.maps.LatLngAltitudeLiteral[] = TRAIL_WAYPOINTS.map(
  (pt) => ({
    lat: pt.lat,
    lng: pt.lng,
    altitude: 14,
  }),
);

export const TOUR_CHAPTERS: ReadonlyArray<TourChapter> = [
  {
    id: 'overview',
    testId: 'chapter-btn-overview',
    chapterNumber: 1,
    title: '1. Emerald Bay Overview',
    shortLabel: 'Emerald Bay',
    subtitle: 'Panoramic glacial bay & Fannette Island',
    placeQuery: 'Emerald Bay State Park, Lake Tahoe',
    markerPosition: { lat: 38.9542, lng: -120.1055, altitude: 22 },
    camera: {
      center: { lat: 38.9542, lng: -120.1055, altitude: 1900 },
      heading: 315,
      tilt: 62,
      range: 3800,
    },
  },
  {
    id: 'trailhead',
    testId: 'chapter-btn-trailhead',
    chapterNumber: 2,
    title: '2. Eagle Falls Trailhead',
    shortLabel: 'Eagle Falls',
    subtitle: 'Granite cascades & alpine trail start',
    placeQuery: 'Eagle Falls Trailhead, South Lake Tahoe',
    markerPosition: { lat: 38.9522, lng: -120.1128, altitude: 24 },
    camera: {
      center: { lat: 38.9522, lng: -120.1128, altitude: 1985 },
      heading: 250,
      tilt: 68,
      range: 1450,
    },
  },
  {
    id: 'ridge',
    testId: 'chapter-btn-ridge',
    chapterNumber: 3,
    title: '3. Rubicon Ridge',
    shortLabel: 'Rubicon Ridge',
    subtitle: 'High-traverse ledge above turquoise waters',
    placeQuery: 'Rubicon Trail, Emerald Bay, Lake Tahoe',
    markerPosition: { lat: 38.9625, lng: -120.1012, altitude: 24 },
    camera: {
      center: { lat: 38.9625, lng: -120.1012, altitude: 2040 },
      heading: 195,
      tilt: 65,
      range: 1650,
    },
  },
  {
    id: 'overlook',
    testId: 'chapter-btn-overlook',
    chapterNumber: 4,
    title: '4. Eagle Point Overlook',
    shortLabel: 'Eagle Point',
    subtitle: 'Headland mouth opening to Lake Tahoe',
    placeQuery: 'Eagle Point Campground, Emerald Bay, Lake Tahoe',
    markerPosition: { lat: 38.9588, lng: -120.0882, altitude: 24 },
    camera: {
      center: { lat: 38.9588, lng: -120.0882, altitude: 1930 },
      heading: 245,
      tilt: 64,
      range: 1850,
    },
  },
  {
    id: 'summit',
    testId: 'chapter-btn-summit',
    chapterNumber: 5,
    title: '5. Tahoe Summit Panorama',
    shortLabel: 'Tahoe Summit',
    subtitle: 'Sierra crest vista across Desolation rim',
    placeQuery: 'Inspiration Point Vista, Emerald Bay, Lake Tahoe',
    markerPosition: { lat: 38.9445, lng: -120.1185, altitude: 26 },
    camera: {
      center: { lat: 38.9445, lng: -120.1185, altitude: 2240 },
      heading: 48,
      tilt: 70,
      range: 3400,
    },
  },
];

export function haversineDistanceKm(
  a: google.maps.LatLngLiteral,
  b: google.maps.LatLngLiteral,
): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const h = sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLng * sinDLng;
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export function buildElevationSeries(
  results: google.maps.ElevationResult[],
): { samples: ElevationSamplePoint[]; metrics: TrailMetrics } {
  const samples: ElevationSamplePoint[] = [];
  let cumulativeKm = 0;
  let minElev = Infinity;
  let maxElev = -Infinity;
  let totalAscent = 0;
  let totalDescent = 0;

  for (let i = 0; i < results.length; i++) {
    const item = results[i];
    const loc = item.location;
    if (!loc) continue;
    const lat = loc.lat();
    const lng = loc.lng();
    const elevationMeters = item.elevation;

    if (samples.length > 0) {
      const prev = samples[samples.length - 1];
      cumulativeKm += haversineDistanceKm({ lat: prev.lat, lng: prev.lng }, { lat, lng });
      const delta = elevationMeters - prev.elevationMeters;
      if (delta > 0) totalAscent += delta;
      else totalDescent += Math.abs(delta);
    }

    if (elevationMeters < minElev) minElev = elevationMeters;
    if (elevationMeters > maxElev) maxElev = elevationMeters;

    samples.push({
      index: i,
      lat,
      lng,
      elevationMeters,
      distanceKm: cumulativeKm,
    });
  }

  return {
    samples,
    metrics: {
      totalDistanceKm: cumulativeKm,
      minElevationM: Number.isFinite(minElev) ? minElev : 0,
      maxElevationM: Number.isFinite(maxElev) ? maxElev : 0,
      totalAscentM: totalAscent,
      totalDescentM: totalDescent,
    },
  };
}
