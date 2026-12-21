export type HazardIncidentType =
  | 'STREET_FLOODING'
  | 'STORM_SURGE'
  | 'DOWNED_POWER_LINE'
  | 'BLOCKED_DRAIN'
  | 'ROAD_WASHOUT';

export interface HazardIncident {
  id: string;
  lat: number;
  lng: number;
  weight: number;
  type: HazardIncidentType;
  label: string;
  address?: string;
  elevationMeters?: number | null;
  weatherSummary?: string;
  reportedAt: string;
  isUserSubmitted?: boolean;
}

export type FloodZoneSeverity = 'CRITICAL' | 'HIGH' | 'MODERATE';

export interface FloodHazardZone {
  id: string;
  name: string;
  severity: FloodZoneSeverity;
  advisory: string;
  surgeDepthEstimate: string;
  fillColor: string;
  strokeColor: string;
  fillOpacity: number;
  paths: google.maps.LatLngLiteral[];
}

export interface WeatherSnapshot {
  available: boolean;
  conditionText: string;
  temperatureC: number | null;
  windSpeedKmh: number | null;
  windGustKmh: number | null;
  windDirection: string;
  precipProbabilityPct: number | null;
  precipQpfMm: number | null;
  relativeHumidityPct: number | null;
  errorReason?: string;
}

export interface DraftIncidentEnrichment {
  lat: number;
  lng: number;
  address: string;
  elevationMeters: number | null;
  weather: WeatherSnapshot;
  loading: boolean;
  inFloodZone: string | null;
}

export interface EmergencyShelter {
  id: string;
  name: string;
  formattedAddress: string;
  location: google.maps.LatLngLiteral;
  types: string[];
  category: 'Hospital' | 'Community Center' | 'Emergency Hub';
  rating: number | null;
  userRatingCount: number | null;
  businessStatus: string | null;
}

export interface EvacuationRouteState {
  shelterId: string;
  shelterName: string;
  origin: google.maps.LatLngLiteral;
  destination: google.maps.LatLngLiteral;
  path: google.maps.LatLngLiteral[];
  distanceMeters: number;
  durationMillis: number;
  avoidedFloodZones: boolean;
  intersectedZoneNames: string[];
  bypassWaypointUsed: google.maps.LatLngLiteral | null;
  loading: boolean;
  error: string | null;
}

export type InfoWindowTarget =
  | { kind: 'shelter'; shelter: EmergencyShelter }
  | { kind: 'incident'; incident: HazardIncident }
  | { kind: 'zone'; zone: FloodHazardZone; position: google.maps.LatLngLiteral };
