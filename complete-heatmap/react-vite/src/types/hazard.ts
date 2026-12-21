export type HazardType =
  | 'Street Flooding'
  | 'Storm Surge'
  | 'Downed Power Line'
  | 'Blocked Evacuation Route'
  | 'Structural Wind Damage';

export type HazardSeverity = 'Moderate' | 'High' | 'Critical';

export interface LatLngPoint {
  lat: number;
  lng: number;
}

export interface CivicIncident {
  id: string;
  lat: number;
  lng: number;
  weight: number;
  type: HazardType;
  severity: HazardSeverity;
  address: string;
  elevationMeters: number | null;
  windSummary: string;
  precipSummary: string;
  notes?: string;
  reportedAt: string;
  isUserReported?: boolean;
}

export interface FloodZone {
  id: string;
  name: string;
  riskLevel: 'Severe Surge' | 'Flash Flood' | 'Coastal Tidal';
  advisory: string;
  fillColor: string;
  strokeColor: string;
  paths: LatLngPoint[];
}

export interface WeatherConditions {
  conditionText: string;
  iconBaseUri?: string;
  temperatureC: number | null;
  temperatureF: number | null;
  windSpeedKmh: number | null;
  windGustKmh: number | null;
  windDirectionCardinal: string | null;
  precipProbabilityPct: number | null;
  precipQuantityMm: number | null;
  relativeHumidity: number | null;
  thunderstormProbabilityPct: number | null;
  status: 'live' | 'unavailable';
  statusMessage?: string;
}

export interface IncidentDraft {
  location: LatLngPoint;
  address: string;
  addressLoading: boolean;
  elevationMeters: number | null;
  elevationLoading: boolean;
  weather: WeatherConditions | null;
  weatherLoading: boolean;
  insideFloodZone: string | null;
}

export interface ShelterPlace {
  id: string;
  name: string;
  address: string;
  location: LatLngPoint;
  types: string[];
  rating: number | null;
  userRatingCount: number | null;
  businessStatus: string | null;
  hoursToday: string | null;
  insideFloodZone: string | null;
  distanceMeters: number;
  placeInstance: google.maps.places.Place;
}

export interface EvacuationRouteSummary {
  originLabel: string;
  originLocation: LatLngPoint;
  shelter: ShelterPlace;
  distanceMeters: number;
  durationMillis: number;
  avoidFloodEnabled: boolean;
  detourApplied: boolean;
  intersectionsDetected: string[];
  remainingFloodIntersections: string[];
  bypassWaypoint: LatLngPoint | null;
  path: LatLngPoint[];
}
