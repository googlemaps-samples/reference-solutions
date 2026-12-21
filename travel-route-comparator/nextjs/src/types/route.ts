export type TravelMode = 'DRIVE' | 'BICYCLE' | 'WALK' | 'TRANSIT';

export interface LatLngPoint {
  lat: number;
  lng: number;
}

export interface PlaceSummary {
  id: string;
  displayName: string;
  formattedAddress: string;
  location: LatLngPoint;
}

export interface RouteModifiersState {
  avoidTolls: boolean;
  avoidHighways: boolean;
  ecoFriendly: boolean;
}

export interface TollInfoSummary {
  estimatedPrice?: Array<{
    currencyCode?: string;
    units?: string;
    nanos?: number;
  }>;
}

export interface ComputedRouteOption {
  index: number;
  routeLabels: string[];
  distanceMeters: number;
  durationSeconds: number;
  staticDurationSeconds: number;
  encodedPolyline: string;
  path: LatLngPoint[];
  localizedDistance: string;
  localizedDuration: string;
  fuelConsumptionMicroliters?: number;
  tollInfo?: TollInfoSummary;
  warnings: string[];
  color: string;
}

export interface ModeComparisonSummary {
  mode: TravelMode;
  durationSeconds: number | null;
  distanceMeters: number | null;
  localizedDuration: string;
  localizedDistance: string;
  loading: boolean;
  error: string | null;
  routes: ComputedRouteOption[];
}

export interface ElevationSamplePoint {
  index: number;
  elevationMeters: number;
  location: LatLngPoint;
  resolutionMeters: number;
  distanceFromStartMeters: number;
  gradePercent: number;
}

export interface ElevationProfileStats {
  samples: ElevationSamplePoint[];
  totalGainMeters: number;
  totalLossMeters: number;
  minElevationMeters: number;
  maxElevationMeters: number;
  maxGradePercent: number;
  totalDistanceMeters: number;
}
