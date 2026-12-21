export type EmissionType = 'GASOLINE' | 'HYBRID' | 'ELECTRIC';

export type RouteOptionKind = 'fastest' | 'eco';

export type RideTierId = 'economy' | 'comfort' | 'green';

export type SimulationPhase = 'idle' | 'to_pickup' | 'on_trip' | 'arrived';

export interface ResolvedPlace {
  id: string;
  displayName: string;
  formattedAddress: string;
  location: google.maps.LatLngLiteral;
}

export interface ComputedRouteInfo {
  kind: RouteOptionKind;
  label: string;
  routeLabels: string[];
  distanceMeters: number;
  durationSeconds: number;
  staticDurationSeconds: number;
  encodedPolyline: string;
  path: google.maps.LatLngLiteral[];
  fuelConsumptionMicroliters: number | null;
  distanceText: string;
  durationText: string;
}

export interface DualRouteComparison {
  fastest: ComputedRouteInfo;
  eco: ComputedRouteInfo;
  sameRoute: boolean;
}

export interface EcoSavingsSummary {
  sameRoute: boolean;
  fuelDeltaLiters: number;
  fuelDeltaGallons: number;
  energyDeltaKwh: number;
  co2SavedKg: number;
  percentSaved: number;
  timeDeltaSeconds: number;
  headline: string;
  detail: string;
}

export interface FareEstimate {
  tierId: RideTierId;
  title: string;
  subtitle: string;
  baseFare: number;
  distanceCharge: number;
  timeCharge: number;
  bookingFee: number;
  totalFare: number;
  ecoCallout?: string;
}

export interface CandidateDriver {
  id: string;
  name: string;
  vehicleModel: string;
  licensePlate: string;
  rating: number;
  emissionType: EmissionType;
  neighborhood: string;
  startLocation: google.maps.LatLngLiteral;
}

export interface DriverMatrixResult {
  driverId: string;
  durationSeconds: number;
  distanceMeters: number;
  durationText: string;
  distanceText: string;
}

export interface DispatchedDriverState {
  driver: CandidateDriver;
  matrixResults: DriverMatrixResult[];
  approachRoute: ComputedRouteInfo;
}
