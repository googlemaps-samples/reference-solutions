export type VehicleStatus = 'en-route' | 'delayed' | 'idle';

export type StatusFilter = 'all' | VehicleStatus;

export interface LatLngPoint {
  lat: number;
  lng: number;
}

export interface FleetVehicle {
  id: string;
  callSign: string;
  driver: string;
  vehicleType: string;
  status: VehicleStatus;
  speedMph: number;
  headingDeg: number;
  position: LatLngPoint;
  nextStop: string;
  etaLabel: string;
  corridor: string;
  delayReason?: string;
  rawTrace: LatLngPoint[];
}

export interface LogisticsHub {
  id: string;
  name: string;
  address: string;
  location: LatLngPoint;
  role: 'depot' | 'stop';
  source: 'places-search' | 'autocomplete';
}

export interface SnappedRoadPoint {
  location: LatLngPoint;
  originalIndex?: number;
  placeId: string;
}

export interface SnapToRoadsResult {
  snappedPoints: SnappedRoadPoint[];
  uniqueRoadSegments: number;
  meanSnapOffsetMeters: number;
  warningMessage?: string;
}

export interface RouteLegSummary {
  distanceMeters: number;
  duration: string;
  durationSeconds: number;
  startLocation?: LatLngPoint;
  endLocation?: LatLngPoint;
}

export interface DispatchRouteResult {
  encodedPolyline: string;
  totalDistanceMeters: number;
  totalDuration: string;
  totalDurationSeconds: number;
  legs: RouteLegSummary[];
  optimizedIntermediateWaypointIndex?: number[];
}

export interface MatrixCell {
  originIndex: number;
  destinationIndex: number;
  distanceMeters: number;
  duration: string;
  durationSeconds: number;
  condition: string;
}
