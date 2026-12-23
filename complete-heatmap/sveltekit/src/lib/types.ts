export interface LatLngPoint {
	lat: number;
	lng: number;
}

export type IncidentType =
	| 'street_flooding'
	| 'storm_surge'
	| 'downed_powerline'
	| 'blocked_road'
	| 'wind_damage';

export interface IncidentTypeMeta {
	value: IncidentType;
	label: string;
	defaultWeight: number;
	badgeColor: string;
}

export interface HazardIncident {
	id: string;
	lat: number;
	lng: number;
	weight: number;
	type: IncidentType;
	address: string;
	elevationMeters: number | null;
	reportedAt: string;
	notes: string;
	userSubmitted?: boolean;
}

export interface FloodZoneDefinition {
	id: string;
	name: string;
	severity: 'severe' | 'high' | 'moderate';
	advisory: string;
	fillColor: string;
	strokeColor: string;
	paths: LatLngPoint[];
}

export interface WeatherSummary {
	conditionText: string;
	temperatureLabel: string;
	windSpeedLabel: string;
	windGustLabel: string;
	windDirection: string;
	precipitationChance: string;
	precipitationAmount: string;
	isAvailable: boolean;
	errorMessage?: string;
}

export interface IncidentEnrichment {
	location: LatLngPoint;
	address: string;
	elevationMeters: number | null;
	elevationResolutionMeters: number | null;
	weather: WeatherSummary;
	insideFloodZones: FloodZoneDefinition[];
	enrichedAt: string;
}

export interface ShelterResult {
	id: string;
	name: string;
	address: string;
	location: LatLngPoint;
	types: string[];
	category: 'hospital' | 'community_center';
	rating: number | null;
	userRatingCount: number | null;
	businessStatus: string | null;
	weekdayDescriptions: string[];
	distanceFromOriginMeters: number;
	insideFloodZone: boolean;
	intersectingZoneNames: string[];
}

export interface RouteStepSummary {
	instruction: string;
	distanceText: string;
}

export interface EvacuationRouteSummary {
	shelterId: string;
	shelterName: string;
	shelterAddress: string;
	distanceMeters: number;
	durationMillis: number;
	avoidFloodActive: boolean;
	bypassApplied: boolean;
	intersectsFloodZone: boolean;
	intersectingZones: string[];
	viaWaypointUsed: LatLngPoint | null;
	steps: RouteStepSummary[];
}
