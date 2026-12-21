export type TravelModeKey = 'DRIVE' | 'BICYCLE' | 'WALK' | 'TRANSIT';

export interface SelectedPlace {
  id: string;
  displayName: string;
  formattedAddress: string;
  location: google.maps.LatLngLiteral;
}

export interface RoutePreferences {
  avoidTolls: boolean;
  avoidHighways: boolean;
  ecoFriendly: boolean;
}

export interface ComputedRouteOption {
  id: string;
  index: number;
  travelMode: TravelModeKey;
  label: string;
  isEcoFriendly: boolean;
  isReferenceRoute: boolean;
  distanceMeters: number;
  distanceLabel: string;
  durationSeconds: number;
  durationLabel: string;
  staticDurationSeconds: number;
  hasTolls: boolean;
  tollLabel: string | null;
  fuelConsumptionLiters: number | null;
  fuelSavingLabel: string | null;
  warnings: string[];
  path: google.maps.LatLngLiteral[];
  encodedPolyline: string;
  color: string;
}

export interface ModeSummary {
  travelMode: TravelModeKey;
  durationLabel: string | null;
  distanceLabel: string | null;
  loading: boolean;
  error: string | null;
}

export interface ElevationSamplePoint {
  index: number;
  elevationMeters: number;
  elevationFeet: number;
  distanceMeters: number;
  distanceMiles: number;
  gradePercent: number;
  location: google.maps.LatLngLiteral;
  resolutionMeters: number;
}

export interface ElevationProfileStats {
  samples: ElevationSamplePoint[];
  totalGainMeters: number;
  totalGainFeet: number;
  totalLossMeters: number;
  totalLossFeet: number;
  minElevationMeters: number;
  minElevationFeet: number;
  maxElevationMeters: number;
  maxElevationFeet: number;
  maxGradePercent: number;
  avgGradePercent: number;
  totalDistanceMeters: number;
}
