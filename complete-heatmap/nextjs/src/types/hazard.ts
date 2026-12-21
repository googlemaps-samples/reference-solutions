export interface LatLngPoint {
  lat: number;
  lng: number;
}

export type IncidentCategory =
  | 'Street Flooding'
  | 'Coastal Storm Surge'
  | 'Downed Power Line'
  | 'Blocked Storm Drain'
  | 'Wind Debris / Tree Down';

export interface HazardIncident {
  id: string;
  lat: number;
  lng: number;
  category: IncidentCategory;
  severity: number; // 1 to 5
  address: string;
  elevationMeters: number | null;
  windSummary: string | null;
  precipitationSummary: string | null;
  notes?: string;
  reportedAt: string;
  isUserSubmitted?: boolean;
}

export interface FloodZonePolygon {
  id: string;
  name: string;
  riskLevel: 'CRITICAL' | 'HIGH';
  advisory: string;
  fillColor: string;
  strokeColor: string;
  paths: LatLngPoint[];
}

export interface EnrichedLocationTelemetry {
  lat: number;
  lng: number;
  address: string;
  placeId: string | null;
  elevationMeters: number | null;
  elevationResolution: number | null;
  insideFloodZone: FloodZonePolygon | null;
  weather: WeatherTelemetry | null;
  errors: string[];
  loading: boolean;
}

export interface WeatherTelemetry {
  conditionText: string;
  conditionType: string;
  iconBaseUri: string | null;
  temperatureC: number | null;
  feelsLikeC: number | null;
  relativeHumidity: number | null;
  windSpeedKmh: number | null;
  windGustKmh: number | null;
  windDirectionCardinal: string | null;
  windDirectionDegrees: number | null;
  precipitationPercent: number | null;
  precipitationType: string | null;
  precipitationQpfMm: number | null;
  thunderstormProbability: number | null;
  observedAt: string | null;
}

export interface EmergencyShelter {
  id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  types: string[];
  categoryLabel: 'Hospital' | 'Community Center' | 'Emergency Shelter';
  rating: number | null;
  userRatingCount: number | null;
  businessStatus: string | null;
  distanceMetersFromOrigin: number;
  insideFloodZone: boolean;
}

export interface RouteStepSummary {
  instruction: string;
  distanceMeters: number;
}

export interface EvacuationRouteSummary {
  shelter: EmergencyShelter;
  origin: LatLngPoint;
  encodedPolyline: string;
  decodedPath: LatLngPoint[];
  distanceMeters: number;
  durationSeconds: number;
  durationLabel: string;
  avoidFloodEnabled: boolean;
  intersectsFloodZone: boolean;
  intersectedZones: string[];
  bypassDetourApplied: boolean;
  viaWaypoints: LatLngPoint[];
  routeLabels: string[];
  steps: RouteStepSummary[];
}
