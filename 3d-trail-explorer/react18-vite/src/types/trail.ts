export type ChapterId = 'overview' | 'trailhead' | 'ridge' | 'overlook' | 'summit';

export interface CameraTarget {
  center: {
    lat: number;
    lng: number;
    altitude: number;
  };
  tilt: number;
  heading: number;
  range: number;
  altitudeMode?: 'ABSOLUTE' | 'RELATIVE_TO_GROUND' | 'CLAMP_TO_GROUND' | 'RELATIVE_TO_MESH';
}

export interface TrailChapter {
  id: ChapterId;
  stepNumber: number;
  buttonTestId: string;
  label: string;
  shortTitle: string;
  badge: string;
  description: string;
  placeQuery: string;
  markerPosition: {
    lat: number;
    lng: number;
    altitude: number;
  };
  pinGlyph: string;
  pinColor: string;
  camera: CameraTarget;
}

export interface ElevationSample {
  index: number;
  lat: number;
  lng: number;
  elevationMeters: number;
  resolutionMeters: number;
  distanceMeters: number;
}

export interface TrailMetrics {
  totalDistanceMeters: number;
  minElevationMeters: number;
  maxElevationMeters: number;
  totalAscentMeters: number;
  totalDescentMeters: number;
}

export interface SelectedLandmark {
  id: string;
  source: 'chapter' | 'place' | 'sample';
  title: string;
  subtitle: string;
  description?: string;
  location: {
    lat: number;
    lng: number;
  };
  elevationMeters?: number | null;
  formattedAddress?: string | null;
  rating?: number | null;
  userRatingCount?: number | null;
  googleMapsURI?: string | null;
  weekdayDescriptions?: string[] | null;
  placeId?: string | null;
}

export interface CameraTelemetry {
  heading: number;
  tilt: number;
  range: number;
  centerLat: number;
  centerLng: number;
}
