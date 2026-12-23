export type HazardType =
  | 'Flash Flooding'
  | 'Storm Surge'
  | 'Drainage Overflow'
  | 'Road Obstruction'
  | 'Downed Power Line';

export interface HeatmapPoint {
  id: string;
  lat: number;
  lng: number;
  weight: number;
  type: HazardType;
  address?: string;
  elevationMeters?: number | null;
  notes?: string;
  timestamp: string;
  isUserReported?: boolean;
}

export interface FloodZone {
  id: string;
  name: string;
  severity: 'critical' | 'elevated';
  description: string;
  path: google.maps.LatLngLiteral[];
  fillColor: string;
  strokeColor: string;
}

export interface WeatherReadout {
  conditionText: string;
  conditionType: string;
  temperatureF: number | null;
  windSpeedMph: number | null;
  windGustMph: number | null;
  windCardinal: string;
  precipProbability: number | null;
  precipQpfInches: number | null;
  thunderstormProbability: number | null;
  relativeHumidity: number | null;
  source: 'live' | 'unavailable';
  errorMessage?: string;
}

export interface IncidentDraft {
  lat: number;
  lng: number;
  address: string;
  elevationMeters: number | null;
  weather: WeatherReadout | null;
  hazardType: HazardType;
  notes: string;
  enriching: boolean;
}

export interface EmergencyShelter {
  id: string;
  name: string;
  address: string;
  location: google.maps.LatLngLiteral;
  types: string[];
  rating: number | null;
  userRatingCount: number | null;
  businessStatus: string | null;
  category: 'hospital' | 'community_center';
}

export interface EvacuationRouteSummary {
  origin: google.maps.LatLngLiteral;
  originLabel: string;
  shelter: EmergencyShelter;
  path: google.maps.LatLngLiteral[];
  distanceText: string;
  durationText: string;
  distanceMeters: number;
  durationMillis: number;
  avoidFloodEnabled: boolean;
  bypassedFloodZones: boolean;
  intersectsFloodZone: boolean;
  intersectingZoneNames: string[];
  viaWaypointUsed: google.maps.LatLngLiteral | null;
}

export interface ActiveInfoWindowData {
  title: string;
  subtitle: string;
  detailLines: string[];
  badge?: string;
}
