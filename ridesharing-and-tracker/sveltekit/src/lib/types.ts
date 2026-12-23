export interface LatLngLiteral {
	lat: number;
	lng: number;
}

export interface ResolvedPlace {
	id: string;
	displayName: string;
	formattedAddress: string;
	location: LatLngLiteral;
}

export type EmissionType = 'GASOLINE' | 'HYBRID' | 'ELECTRIC';

export type RouteOptionKey = 'fastest' | 'eco';

export type FareTierKey = 'economy' | 'comfort' | 'green';

export interface ComputedRoute {
	key: RouteOptionKey;
	label: string;
	routeLabels: string[];
	distanceMeters: number;
	durationSeconds: number;
	staticDurationSeconds: number;
	encodedPolyline: string;
	fuelConsumptionMicroliters: number;
	localizedDistance?: string;
	localizedDuration?: string;
}

export interface CandidateDriver {
	id: string;
	name: string;
	vehicle: string;
	plate: string;
	rating: number;
	tier: FareTierKey;
	emissionType: EmissionType;
	location: LatLngLiteral;
	etaSeconds?: number;
	distanceMeters?: number;
}

export type DispatchPhase =
	| 'IDLE'
	| 'DISPATCHING'
	| 'EN_ROUTE_TO_PICKUP'
	| 'ARRIVED_AT_PICKUP'
	| 'IN_TRANSIT_TO_DROPOFF'
	| 'COMPLETED';

export interface EcoMetrics {
	fastestLiters: number;
	ecoLiters: number;
	savedLiters: number;
	savedGallons: number;
	savedPercent: number;
	co2SavedKg: number;
	fastestKwhEq: number;
	ecoKwhEq: number;
	savedKwhEq: number;
	isSameRoute: boolean;
	hasFuelData: boolean;
}

export interface FareEstimate {
	key: FareTierKey;
	name: string;
	subtitle: string;
	badge: string;
	totalFare: number;
	baseFare: number;
	distanceFare: number;
	timeFare: number;
	etaOffsetMin: number;
}
