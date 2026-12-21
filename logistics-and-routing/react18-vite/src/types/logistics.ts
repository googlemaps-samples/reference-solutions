export type VehicleStatus = 'EN_ROUTE' | 'DELAYED' | 'IDLE';

export type StatusFilter = 'ALL' | VehicleStatus;

export interface LatLngPoint {
  lat: number;
  lng: number;
}

export interface FleetVehicle {
  id: string;
  unitName: string;
  driverName: string;
  vehicleClass: string;
  status: VehicleStatus;
  speedMph: number;
  headingDeg: number;
  corridor: string;
  nextStopLabel: string;
  etaMinutes: number | null;
  position: LatLngPoint;
  rawBreadcrumbs: LatLngPoint[];
}

export interface LogisticsHub {
  id: string;
  placeId: string;
  name: string;
  address: string;
  location: LatLngPoint;
  isDepot?: boolean;
  selectedForDispatch: boolean;
  source: 'depot' | 'places-search' | 'autocomplete';
}

export interface SnappedRoadTrace {
  vehicleId: string;
  rawPoints: LatLngPoint[];
  snappedPoints: LatLngPoint[];
  roadSegmentPlaceIds: string[];
  meanSnapOffsetMeters: number | null;
  warningMessage?: string;
}

export interface DispatchLegSummary {
  fromName: string;
  toName: string;
  distanceMeters: number;
  durationSeconds: number;
}

export interface DispatchRouteSummary {
  path: LatLngPoint[];
  totalDistanceMeters: number;
  totalDurationSeconds: number;
  orderedStopNames: string[];
  optimizedIndices: number[];
  legs: DispatchLegSummary[];
}

export interface MatrixEntry {
  destinationId: string;
  destinationName: string;
  distanceMeters: number | null;
  durationSeconds: number | null;
  condition: string;
}

export type ActiveSelection =
  | { kind: 'vehicle'; id: string }
  | { kind: 'hub'; id: string }
  | null;
