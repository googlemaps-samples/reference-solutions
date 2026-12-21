export type VehicleStatus = 'en-route' | 'delayed' | 'idle';

export type StatusFilter = 'all' | VehicleStatus;

export interface LatLngPoint {
  lat: number;
  lng: number;
}

export interface FleetVehicle {
  id: string;
  callsign: string;
  driver: string;
  vehicleType: string;
  status: VehicleStatus;
  speedMph: number;
  headingDeg: number;
  position: LatLngPoint;
  nextStop: string;
  etaText: string;
  corridorName: string;
  rawGpsBreadcrumbs: LatLngPoint[];
}

export interface LogisticsHub {
  id: string;
  placeId?: string;
  name: string;
  address: string;
  position: LatLngPoint;
  source: 'depot' | 'places' | 'autocomplete';
  selected: boolean;
}

export interface SnappedPointItem {
  location: {
    latitude: number;
    longitude: number;
  };
  originalIndex?: number;
  placeId: string;
}

export interface RoadSnapAnalysis {
  vehicleId: string;
  rawCount: number;
  snappedCount: number;
  uniqueRoadSegments: number;
  meanOffsetMeters: number;
  snappedPath: LatLngPoint[];
  warningMessage: string | null;
  errorMessage: string | null;
  sourceLabel: 'Roads API (v1/snapToRoads)' | 'Unavailable';
}

export interface DispatchLegSummary {
  index: number;
  fromLabel: string;
  toLabel: string;
  distanceMeters: number;
  durationSeconds: number;
}

export interface RouteMatrixEntry {
  originLabel: string;
  destinationId: string;
  destinationLabel: string;
  distanceMeters: number | null;
  durationSeconds: number | null;
  condition: string;
}

export interface DispatchComputation {
  totalDistanceMeters: number;
  totalDurationSeconds: number;
  orderedStopLabels: string[];
  legs: DispatchLegSummary[];
  matrixRows: RouteMatrixEntry[];
  optimizedOrderApplied: boolean;
  matrixSource: 'RouteMatrix.computeRouteMatrix' | 'Route.computeRoutes legs';
}
