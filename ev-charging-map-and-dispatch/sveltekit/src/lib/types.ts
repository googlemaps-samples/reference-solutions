export type ProviderCategory = 'ev_charging' | 'auto_repair';
export type CategoryFilter = 'all' | ProviderCategory;
export type RadiusOption = 5000 | 10000 | 15000;

export interface LatLngPoint {
	lat: number;
	lng: number;
}

export interface EvConnectorSummary {
	connectorCount: number;
	availableCount: number | null;
	maxKw: number | null;
	connectorTypes: string[];
}

export interface HoursStatus {
	label: string;
	isOpenNow: boolean | null;
	todaySummary: string | null;
}

export interface DispatchProvider {
	id: string;
	name: string;
	address: string;
	location: LatLngPoint;
	category: ProviderCategory;
	rating: number | null;
	userRatingCount: number | null;
	phone: string | null;
	googleMapsUri: string | null;
	evSummary: EvConnectorSummary | null;
	hoursStatus: HoursStatus;
	distanceMeters: number | null;
	durationMillis: number | null;
	etaEstimated: boolean;
	placeRef?: google.maps.places.Place;
}

export interface RouteStepItem {
	instruction: string;
	maneuver: string;
	distanceText: string;
	durationText: string;
}

export interface ActiveRouteInfo {
	providerId: string;
	providerName: string;
	providerCategory: ProviderCategory;
	providerAddress: string;
	distanceText: string;
	durationText: string;
	steps: RouteStepItem[];
	googleMapsUri: string | null;
}
