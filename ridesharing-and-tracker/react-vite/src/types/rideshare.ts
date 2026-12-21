export interface LatLngPoint {
  lat: number;
  lng: number;
}

export interface ResolvedPlace {
  id: string;
  displayName: string;
  formattedAddress: string;
  location: LatLngPoint;
}

export type EmissionType = 'GASOLINE' | 'HYBRID' | 'ELECTRIC';

export type RouteVariant = 'fastest' | 'eco';

export interface ComputedRouteOption {
  variant: RouteVariant;
  routeLabels: string[];
  distanceMeters: number;
  durationSeconds: number;
  staticDurationSeconds: number;
  encodedPolyline: string;
  path: LatLngPoint[];
  fuelConsumptionMicroliters: number | null;
  distanceText: string;
  durationText: string;
  sameAsFastest?: boolean;
}

export interface EcoSavingsSummary {
  hasEcoAlternative: boolean;
  sameRouteAsFastest: boolean;
  fuelSavedLiters: number;
  fuelSavedPercent: number;
  energySavedKwh: number;
  co2SavedGrams: number;
  timeDeltaSeconds: number;
  emissionType: EmissionType;
}

export type FareTierId = 'economy' | 'comfort' | 'green';

export interface FareEstimate {
  id: FareTierId;
  name: string;
  subtitle: string;
  badge?: string;
  totalUsd: number;
  baseFareUsd: number;
  distanceFareUsd: number;
  timeFareUsd: number;
  bookingFeeUsd: number;
  etaMinutes: number;
  co2SavingsCallout?: string;
}

export interface CandidateDriver {
  id: string;
  name: string;
  rating: number;
  vehicleModel: string;
  licensePlate: string;
  vehicleType: 'Economy' | 'Comfort' | 'Green EV';
  emissionType: EmissionType;
  location: LatLngPoint;
  matrixDistanceMeters?: number;
  matrixDurationSeconds?: number;
}

export type DispatchPhase =
  | 'idle'
  | 'approaching_pickup'
  | 'arrived_pickup'
  | 'en_route_dropoff'
  | 'completed';

export interface DriverSimulationState {
  phase: DispatchPhase;
  isPaused: boolean;
  dispatchedDriver: CandidateDriver | null;
  approachPath: LatLngPoint[];
  approachDurationSeconds: number;
  approachDistanceMeters: number;
  tripPath: LatLngPoint[];
  tripDurationSeconds: number;
  tripDistanceMeters: number;
  currentPosition: LatLngPoint | null;
  currentHeading: number;
  remainingEtaSeconds: number;
  remainingDistanceMeters: number;
  progressPercent: number;
}
