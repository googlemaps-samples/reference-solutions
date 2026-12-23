export type DayId = 'day1' | 'day2';

export type DiscoveryCategory = 'attractions' | 'restaurants' | 'hotels';

export type TravelModeChoice = 'DRIVE' | 'WALK' | 'TRANSIT';

export interface LatLngPoint {
	lat: number;
	lng: number;
}

export interface DestinationPreset {
	id: string;
	name: string;
	country: string;
	center: LatLngPoint;
	zoom: number;
	queryHint: string;
}

export interface PlacePhotoAttribution {
	displayName: string;
	uri: string | null;
}

export interface PlaceItem {
	id: string;
	displayName: string;
	formattedAddress: string;
	location: LatLngPoint;
	rating: number | null;
	userRatingCount: number | null;
	weekdayDescriptions: string[];
	photoUri: string | null;
	photoAttribution: PlacePhotoAttribution | null;
	primaryTypeDisplayName: string | null;
	priceLevel: string | null;
	googleMapsUri: string | null;
	utcOffsetMinutes: number | null;
	category: DiscoveryCategory | 'destination';
}

export interface TimeZoneInfo {
	timeZoneId: string;
	timeZoneName: string;
	rawOffsetSeconds: number;
	dstOffsetSeconds: number;
	totalOffsetMinutes: number;
	source: 'timezone-api' | 'places-offset' | 'local-fallback';
}

export interface RouteLegSummary {
	fromName: string;
	toName: string;
	distanceMeters: number;
	durationMillis: number;
}

export interface RouteSummary {
	day: DayId;
	travelMode: TravelModeChoice;
	distanceMeters: number;
	durationMillis: number;
	path: google.maps.LatLngLiteral[];
	legs: RouteLegSummary[];
	optimizedOrderApplied: boolean;
	optimizedIntermediateIndices: number[];
	notice: string | null;
}

export const DAY_META: Record<
	DayId,
	{
		label: string;
		shortLabel: string;
		color: string;
		borderColor: string;
		softBg: string;
	}
> = {
	day1: {
		label: 'Day 1',
		shortLabel: 'D1',
		color: '#0F766E',
		borderColor: '#115E59',
		softBg: '#CCFBF1'
	},
	day2: {
		label: 'Day 2',
		shortLabel: 'D2',
		color: '#D97706',
		borderColor: '#B45309',
		softBg: '#FEF3C7'
	}
};

export const DESTINATION_PRESETS: DestinationPreset[] = [
	{
		id: 'tokyo',
		name: 'Tokyo',
		country: 'Japan',
		center: { lat: 35.6812, lng: 139.7671 },
		zoom: 12,
		queryHint: 'Tokyo'
	},
	{
		id: 'kyoto',
		name: 'Kyoto',
		country: 'Japan',
		center: { lat: 35.0116, lng: 135.7681 },
		zoom: 13,
		queryHint: 'Kyoto'
	},
	{
		id: 'paris',
		name: 'Paris',
		country: 'France',
		center: { lat: 48.8566, lng: 2.3522 },
		zoom: 12,
		queryHint: 'Paris'
	},
	{
		id: 'london',
		name: 'London',
		country: 'United Kingdom',
		center: { lat: 51.5072, lng: -0.1276 },
		zoom: 12,
		queryHint: 'London'
	},
	{
		id: 'new-york',
		name: 'New York',
		country: 'United States',
		center: { lat: 40.758, lng: -73.9855 },
		zoom: 12,
		queryHint: 'New York'
	},
	{
		id: 'sydney',
		name: 'Sydney',
		country: 'Australia',
		center: { lat: -33.8688, lng: 151.2093 },
		zoom: 12,
		queryHint: 'Sydney'
	}
];
