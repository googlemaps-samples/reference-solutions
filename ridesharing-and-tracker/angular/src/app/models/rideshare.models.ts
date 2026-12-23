export type EmissionType = 'GASOLINE' | 'HYBRID' | 'ELECTRIC';

export type RouteOptionType = 'fastest' | 'eco';

export type FareTierId = 'economy' | 'comfort' | 'green';

export type DispatchPhase =
  | 'idle'
  | 'en_route_to_pickup'
  | 'in_trip'
  | 'completed';

export interface PlacePoint {
  id: string;
  displayName: string;
  formattedAddress: string;
  location: google.maps.LatLngLiteral;
}

export interface ComputedRouteInfo {
  type: RouteOptionType;
  labels: string[];
  distanceMeters: number;
  durationSeconds: number;
  staticDurationSeconds: number;
  trafficDelaySeconds: number;
  fuelConsumptionMicroliters: number;
  path: google.maps.LatLngLiteral[];
  localizedDistance?: string;
  localizedDuration?: string;
  isSameAsFastest?: boolean;
}

export interface EcoSavingsSummary {
  fuelSavedLiters: number;
  fuelSavedGallons: number;
  energySavedKwh: number;
  co2SavedGrams: number;
  percentSaved: number;
  timeDeltaSeconds: number;
  routesIdentical: boolean;
}

export interface FareEstimate {
  id: FareTierId;
  name: string;
  tagline: string;
  vehicleBadge: string;
  baseFare: number;
  distanceFare: number;
  timeFare: number;
  ecoCredit: number;
  totalFare: number;
  distanceMiles: number;
  durationMinutes: number;
  ecoCallout: string;
}

export interface CandidateDriver {
  id: string;
  name: string;
  rating: number;
  tripsCompleted: number;
  vehicleModel: string;
  vehicleColor: string;
  plate: string;
  emissionType: EmissionType;
  location: google.maps.LatLngLiteral;
  etaToPickupSeconds?: number;
  distanceToPickupMeters?: number;
}

export interface DispatchSimulationState {
  phase: DispatchPhase;
  isRunning: boolean;
  assignedDriver: CandidateDriver | null;
  approachPath: google.maps.LatLngLiteral[];
  approachDurationSeconds: number;
  approachDistanceMeters: number;
  driverPosition: google.maps.LatLngLiteral | null;
  driverHeading: number;
  remainingEtaSeconds: number;
  remainingDistanceMeters: number;
  progressPercent: number;
  statusLabel: string;
}
