export type PlaceCategory = 'restaurant' | 'cafe' | 'museum' | 'park';
export type CategoryFilter = 'all' | PlaceCategory;

export interface CategoryMeta {
	id: PlaceCategory;
	label: string;
	pluralLabel: string;
	glyphText: string;
	background: string;
	borderColor: string;
}

export const PLACE_CATEGORIES: PlaceCategory[] = ['restaurant', 'cafe', 'museum', 'park'];

export const CATEGORY_META: Record<PlaceCategory, CategoryMeta> = {
	restaurant: {
		id: 'restaurant',
		label: 'Restaurant',
		pluralLabel: 'Restaurants',
		glyphText: 'R',
		background: '#d9483b',
		borderColor: '#991b1b'
	},
	cafe: {
		id: 'cafe',
		label: 'Cafe',
		pluralLabel: 'Cafes',
		glyphText: 'C',
		background: '#b45309',
		borderColor: '#78350f'
	},
	museum: {
		id: 'museum',
		label: 'Museum',
		pluralLabel: 'Museums',
		glyphText: 'M',
		background: '#4338ca',
		borderColor: '#312e81'
	},
	park: {
		id: 'park',
		label: 'Park',
		pluralLabel: 'Parks',
		glyphText: 'P',
		background: '#15803d',
		borderColor: '#14532d'
	}
};

export interface NeighborhoodPreset {
	id: string;
	label: string;
	center: { lat: number; lng: number };
	zoom: number;
}

export const NEIGHBORHOOD_PRESETS: NeighborhoodPreset[] = [
	{
		id: 'covent-garden',
		label: 'Covent Garden / West End',
		center: { lat: 51.5118, lng: -0.128 },
		zoom: 13
	},
	{
		id: 'soho',
		label: 'Soho',
		center: { lat: 51.5136, lng: -0.1365 },
		zoom: 14
	},
	{
		id: 'south-bank',
		label: 'South Bank',
		center: { lat: 51.5055, lng: -0.114 },
		zoom: 14
	},
	{
		id: 'bloomsbury',
		label: 'Bloomsbury',
		center: { lat: 51.5229, lng: -0.1282 },
		zoom: 14
	}
];

export const SEARCH_RADIUS_METERS = 5000;

export interface PlaceReview {
	authorName: string;
	authorUri: string | null;
	rating: number | null;
	relativePublishTimeDescription: string | null;
	text: string | null;
}

export interface PlaceItem {
	id: string;
	displayName: string;
	formattedAddress: string;
	location: { lat: number; lng: number };
	category: PlaceCategory;
	primaryType: string | null;
	primaryTypeDisplayName: string | null;
	types: string[];
	rating: number | null;
	userRatingCount: number | null;
	priceLevel: string | null;
	weekdayDescriptions: string[];
	photoUrl: string | null;
	googleMapsURI: string | null;
	websiteURI: string | null;
	internationalPhoneNumber: string | null;
	reviews: PlaceReview[];
	detailsLoaded: boolean;
}

export interface ReverseGeocodeInfo {
	lat: number;
	lng: number;
	formattedAddress: string;
	placeId: string;
	locality: string | null;
	plusCode: string | null;
}

export interface CommunitySpot {
	id: string;
	name: string;
	note: string;
	address: string;
	lat: number;
	lng: number;
	placeId: string;
	createdAt: string;
}

export function inferPlaceCategory(
	primaryType: string | null | undefined,
	types: string[] | undefined,
	fallback: PlaceCategory = 'restaurant'
): PlaceCategory {
	const candidates = [primaryType ?? '', ...(types ?? [])].map((t) => t.toLowerCase());
	for (const candidate of candidates) {
		if (candidate === 'cafe' || candidate === 'coffee_shop' || candidate === 'bakery') {
			return 'cafe';
		}
		if (candidate === 'museum' || candidate === 'art_gallery') {
			return 'museum';
		}
		if (candidate === 'park' || candidate === 'national_park' || candidate === 'garden') {
			return 'park';
		}
		if (candidate === 'restaurant' || candidate.endsWith('_restaurant')) {
			return 'restaurant';
		}
	}
	return fallback;
}

export function formatPriceLevel(priceLevel: string | null | undefined): string {
	switch (priceLevel) {
		case 'FREE':
		case 'PRICE_LEVEL_FREE':
			return 'Free';
		case 'INEXPENSIVE':
		case 'PRICE_LEVEL_INEXPENSIVE':
			return '£';
		case 'MODERATE':
		case 'PRICE_LEVEL_MODERATE':
			return '££';
		case 'EXPENSIVE':
		case 'PRICE_LEVEL_EXPENSIVE':
			return '£££';
		case 'VERY_EXPENSIVE':
		case 'PRICE_LEVEL_VERY_EXPENSIVE':
			return '££££';
		default:
			return '—';
	}
}

export function getTodayHours(weekdayDescriptions: string[]): string {
	if (!weekdayDescriptions.length) {
		return 'Hours not listed';
	}
	const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
	const todayName = dayNames[new Date().getDay()];
	const match = weekdayDescriptions.find((line) => line.startsWith(todayName));
	if (match) {
		return match;
	}
	return weekdayDescriptions[0];
}
