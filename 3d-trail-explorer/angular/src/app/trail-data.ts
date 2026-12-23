export interface CameraState {
  center: {
    lat: number;
    lng: number;
    altitude: number;
  };
  heading: number;
  tilt: number;
  range: number;
}

export interface TourChapter {
  id: 'overview' | 'trailhead' | 'ridge' | 'overlook' | 'summit';
  testId: string;
  stepNumber: number;
  label: string;
  shortTitle: string;
  subtitle: string;
  description: string;
  placeQuery: string;
  markerPosition: {
    lat: number;
    lng: number;
    altitude: number;
  };
  camera: CameraState;
}

export const ATTRIBUTION_ID = 'gmp_git_agentsamples_v1.0.0';
export const INITIAL_CENTER = { lat: 38.9542, lng: -120.1103, altitude: 1920 };
export const SEED_SEARCH_QUERY = 'Emerald Bay State Park, Lake Tahoe';

/**
 * Continuous 3D hiking trail corridor tracing Emerald Bay, Eagle Falls,
 * Rubicon Ridge, and Eagle Point Overlook in Lake Tahoe, California.
 */
export const LAKE_TAHOE_TRAIL_PATH: ReadonlyArray<{ lat: number; lng: number }> = [
  { lat: 38.9519, lng: -120.1190 }, // Eagle Falls Trailhead
  { lat: 38.9526, lng: -120.1174 },
  { lat: 38.9533, lng: -120.1157 },
  { lat: 38.9539, lng: -120.1144 }, // Vikingsholm Cove Approach
  { lat: 38.9548, lng: -120.1135 },
  { lat: 38.9562, lng: -120.1128 },
  { lat: 38.9579, lng: -120.1120 },
  { lat: 38.9598, lng: -120.1105 },
  { lat: 38.9616, lng: -120.1086 },
  { lat: 38.9636, lng: -120.1052 }, // Rubicon Ridge Traverse
  { lat: 38.9653, lng: -120.1021 },
  { lat: 38.9665, lng: -120.0989 },
  { lat: 38.9648, lng: -120.0966 },
  { lat: 38.9615, lng: -120.0956 },
  { lat: 38.9588, lng: -120.0954 },
  { lat: 38.9571, lng: -120.0958 }, // Eagle Point Overlook
  { lat: 38.9554, lng: -120.0982 },
  { lat: 38.9534, lng: -120.1024 },
  { lat: 38.9512, lng: -120.1072 },
  { lat: 38.9488, lng: -120.1124 },
  { lat: 38.9472, lng: -120.1176 },
  { lat: 38.9459, lng: -120.1232 },
  { lat: 38.9445, lng: -120.1285 }, // Tahoe Summit / Alpine Crest
];

export const TOUR_CHAPTERS: ReadonlyArray<TourChapter> = [
  {
    id: 'overview',
    testId: 'chapter-btn-overview',
    stepNumber: 1,
    label: '1. Emerald Bay Overview',
    shortTitle: 'Emerald Bay Overview',
    subtitle: 'Glacial Fjord & Fannette Island',
    description:
      'High-altitude establishing view across Emerald Bay State Park, framing Fannette Island and the surrounding Sierra Nevada granite basin.',
    placeQuery: 'Emerald Bay State Park, Lake Tahoe',
    markerPosition: { lat: 38.9542, lng: -120.1103, altitude: 35 },
    camera: {
      center: { lat: 38.9542, lng: -120.1103, altitude: 1920 },
      heading: 318,
      tilt: 64,
      range: 3200,
    },
  },
  {
    id: 'trailhead',
    testId: 'chapter-btn-trailhead',
    stepNumber: 2,
    label: '2. Eagle Falls Trailhead',
    shortTitle: 'Eagle Falls Trailhead',
    subtitle: 'Granite Cascade & Trail Entry',
    description:
      'Steep granite switchbacks and snowmelt cascades marking the western trailhead ascent above Emerald Bay.',
    placeQuery: 'Eagle Falls Trailhead, South Lake Tahoe',
    markerPosition: { lat: 38.9519, lng: -120.1190, altitude: 40 },
    camera: {
      center: { lat: 38.9519, lng: -120.1190, altitude: 2010 },
      heading: 58,
      tilt: 68,
      range: 1150,
    },
  },
  {
    id: 'ridge',
    testId: 'chapter-btn-ridge',
    stepNumber: 3,
    label: '3. Rubicon Ridge',
    shortTitle: 'Rubicon Ridge',
    subtitle: 'North Shore Cliffside Traverse',
    description:
      'Exposed pine-and-granite contour hugging the northern rim with sweeping sightlines down into the turquoise cove.',
    placeQuery: 'Rubicon Trail, Emerald Bay, CA',
    markerPosition: { lat: 38.9636, lng: -120.1052, altitude: 45 },
    camera: {
      center: { lat: 38.9636, lng: -120.1052, altitude: 2045 },
      heading: 152,
      tilt: 66,
      range: 1450,
    },
  },
  {
    id: 'overlook',
    testId: 'chapter-btn-overlook',
    stepNumber: 4,
    label: '4. Eagle Point Overlook',
    shortTitle: 'Eagle Point Overlook',
    subtitle: 'Bay Mouth & Deep Water Threshold',
    description:
      'Rocky headland guarding the entrance to Emerald Bay where deep cobalt Lake Tahoe meets the shallow glacial sill.',
    placeQuery: 'Eagle Point Campground, Emerald Bay, CA',
    markerPosition: { lat: 38.9571, lng: -120.0958, altitude: 40 },
    camera: {
      center: { lat: 38.9571, lng: -120.0958, altitude: 1945 },
      heading: 262,
      tilt: 70,
      range: 1350,
    },
  },
  {
    id: 'summit',
    testId: 'chapter-btn-summit',
    stepNumber: 5,
    label: '5. Tahoe Summit Panorama',
    shortTitle: 'Tahoe Summit Panorama',
    subtitle: 'Alpine Crest Overlook',
    description:
      'Elevated crest looking northeast over the entire Emerald Bay amphitheater and the Desolation Wilderness ridgeline.',
    placeQuery: 'Inspiration Point, Emerald Bay, CA',
    markerPosition: { lat: 38.9445, lng: -120.1285, altitude: 55 },
    camera: {
      center: { lat: 38.9445, lng: -120.1285, altitude: 2490 },
      heading: 42,
      tilt: 72,
      range: 2400,
    },
  },
];
