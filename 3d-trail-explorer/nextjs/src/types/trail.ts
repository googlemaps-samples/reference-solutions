export interface LatLngPoint {
  lat: number;
  lng: number;
}

export interface LatLngAltitudePoint extends LatLngPoint {
  altitude: number;
}

export interface CameraPreset {
  center: LatLngAltitudePoint;
  range: number;
  tilt: number;
  heading: number;
  durationMillis?: number;
}

export interface ChapterStop {
  id: 'overview' | 'trailhead' | 'ridge' | 'overlook' | 'summit';
  testId: string;
  glyphText: string;
  shortLabel: string;
  title: string;
  terrainZone: string;
  summary: string;
  markerPosition: LatLngAltitudePoint;
  camera: CameraPreset;
}

export interface ElevationSample {
  index: number;
  lat: number;
  lng: number;
  elevationMeters: number;
  resolutionMeters: number | null;
  distanceMeters: number;
}

export interface TrailMetrics {
  totalDistanceMeters: number;
  minElevationMeters: number;
  maxElevationMeters: number;
  totalAscentMeters: number;
  totalDescentMeters: number;
  sampleCount: number;
}

export interface PlaceSummary {
  id: string;
  displayName: string;
  formattedAddress: string;
  location: LatLngPoint;
  rating: number | null;
  userRatingCount: number | null;
  googleMapsUri: string | null;
  elevationMeters: number | null;
  source: 'chapter' | 'search' | 'autocomplete';
}

export interface AutocompletePrediction {
  placeId: string;
  text: string;
  mainText: string;
  secondaryText: string;
}

export interface CameraTelemetry {
  heading: number;
  tilt: number;
  range: number;
  lat: number;
  lng: number;
}
