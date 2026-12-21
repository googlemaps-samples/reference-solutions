export type LatLngLiteral = {
  lat: number;
  lng: number;
};

export type PlaceSelection = {
  id: string;
  displayName: string;
  formattedAddress: string;
  location: LatLngLiteral;
};

export type EmissionType = 'GASOLINE' | 'HYBRID' | 'ELECTRIC';

export type RouteOptionKey = 'fastest' | 'eco';

export type FareTierId = 'economy' | 'comfort' | 'green';

export interface ComputedRouteSummary {
  id: RouteOptionKey;
  distanceMeters: number;
  durationSeconds: number;
  staticDurationSeconds: number;
  encodedPolyline: string;
  routeLabels: string[];
  fuelConsumptionMicroliters: number | null;
  localizedDistance: string;
  localizedDuration: string;
}

export interface EcoComparisonMetrics {
  isSamePhysicalRoute: boolean;
  fastestFuelLiters: number | null;
  ecoFuelLiters: number | null;
  fuelSavedLiters: number;
  fuelSavedGallons: number;
  fuelSavingsPercent: number;
  co2SavedKg: number;
  energySavedKwh: number;
  timeDeltaSeconds: number;
  emissionType: EmissionType;
}

export interface FareTier {
  id: FareTierId;
  name: string;
  subtitle: string;
  badge: string;
  baseFare: number;
  distanceCharge: number;
  timeCharge: number;
  bookingFee: number;
  totalFare: number;
  distanceMiles: number;
  durationMinutes: number;
  ecoCallout: string | null;
}

export interface CandidateDriver {
  id: string;
  name: string;
  vehicleModel: string;
  vehicleYear: number;
  emissionType: 'ELECTRIC' | 'HYBRID';
  licensePlate: string;
  rating: number;
  location: LatLngLiteral;
  neighborhood: string;
}

export interface DriverMatrixEntry {
  driverId: string;
  durationSeconds: number;
  distanceMeters: number;
  etaMinutes: number;
}

export type DispatchPhase =
  | 'IDLE'
  | 'EN_ROUTE_TO_PICKUP'
  | 'ARRIVING_AT_PICKUP'
  | 'TRIP_IN_PROGRESS'
  | 'ARRIVED_AT_DROPOFF';

export interface LiveDriverTelemetry {
  phase: DispatchPhase;
  statusLabel: string;
  remainingEtaSeconds: number;
  remainingDistanceMeters: number;
  progressPercent: number;
  currentHeading: number;
}
