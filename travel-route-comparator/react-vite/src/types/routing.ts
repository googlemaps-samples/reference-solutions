export type TravelModeKey = 'DRIVING' | 'BICYCLING' | 'WALKING' | 'TRANSIT';

export interface PlaceEndpoint {
  id?: string;
  name: string;
  address: string;
  location: google.maps.LatLngLiteral;
}

export interface RouteModifiersState {
  avoidTolls: boolean;
  avoidHighways: boolean;
  ecoFriendly: boolean;
}

export interface ComputedRouteOption {
  id: string;
  index: number;
  route: google.maps.routes.Route;
  color: string;
  label: string;
  isEcoFriendly: boolean;
  hasTolls: boolean;
  tollText: string | null;
  fuelLitersText: string | null;
  durationText: string;
  durationMillis: number;
  distanceText: string;
  distanceMeters: number;
  description: string;
  warnings: string[];
  path: google.maps.LatLngLiteral[];
}

export interface ModeRoutesResult {
  status: 'idle' | 'loading' | 'success' | 'error';
  routes: ComputedRouteOption[];
  error?: string;
}

export interface ElevationSamplePoint {
  index: number;
  distanceMeters: number;
  distanceKm: number;
  elevationMeters: number;
  gradePercent: number;
  location: google.maps.LatLngLiteral;
  resolution: number;
}

export interface ElevationProfileSummary {
  samples: ElevationSamplePoint[];
  totalGainMeters: number;
  totalLossMeters: number;
  minElevationMeters: number;
  maxElevationMeters: number;
  maxGradePercent: number;
  avgGradePercent: number;
}
