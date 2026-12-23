export type VehicleStatus = 'En Route' | 'Delayed' | 'Idle';

export type StatusFilter = 'All' | VehicleStatus;

export interface LatLngPoint {
	lat: number;
	lng: number;
}

export interface FleetVehicle {
	id: string;
	unitName: string;
	driver: string;
	vehicleClass: string;
	status: VehicleStatus;
	speedMph: number;
	headingDeg: number;
	corridor: string;
	position: LatLngPoint;
	rawGpsTrace: LatLngPoint[];
	fallbackNextStopLabel: string;
	etaMinutes: number | null;
	distanceMeters: number | null;
	assignedHubIndex: number;
}

export interface LogisticsHub {
	id: string;
	name: string;
	address: string;
	location: LatLngPoint;
	source: 'places-search' | 'autocomplete';
}

export interface SnappedPointResult {
	location: LatLngPoint;
	originalIndex?: number;
	placeId: string;
}

export interface SnapMetrics {
	rawCount: number;
	snappedCount: number;
	uniqueRoadSegments: number;
	meanOffsetMeters: number;
	warningMessage?: string;
}

export interface RouteLegSummary {
	legIndex: number;
	fromName: string;
	toName: string;
	durationSeconds: number;
	distanceMeters: number;
}

export interface DispatchRouteSummary {
	totalDurationSeconds: number;
	totalDistanceMeters: number;
	encodedPolyline: string;
	optimizedOrder: number[] | null;
	legs: RouteLegSummary[];
}

export interface MatrixCellResult {
	originIndex: number;
	destinationIndex: number;
	originName: string;
	destinationName: string;
	durationSeconds: number | null;
	distanceMeters: number | null;
	condition: string;
}
