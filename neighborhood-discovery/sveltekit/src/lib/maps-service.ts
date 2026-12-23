import { importLibrary, setOptions } from '@googlemaps/js-api-loader';
import {
	CATEGORY_META,
	PLACE_CATEGORIES,
	inferPlaceCategory,
	type CategoryFilter,
	type PlaceCategory,
	type PlaceItem,
	type PlaceReview,
	type ReverseGeocodeInfo
} from './types';

export interface MapsContext {
	Map: typeof google.maps.Map;
	Circle: typeof google.maps.Circle;
	InfoWindow: typeof google.maps.InfoWindow;
	AdvancedMarkerElement: typeof google.maps.marker.AdvancedMarkerElement;
	PinElement: typeof google.maps.marker.PinElement;
	Place: typeof google.maps.places.Place;
	PlaceAutocompleteElement: typeof google.maps.places.PlaceAutocompleteElement;
	SearchNearbyRankPreference: typeof google.maps.places.SearchNearbyRankPreference;
	Geocoder: typeof google.maps.Geocoder;
	LatLngBounds: typeof google.maps.LatLngBounds;
	geocoder: google.maps.Geocoder;
}

const NEARBY_FIELDS: string[] = [
	'id',
	'displayName',
	'formattedAddress',
	'location',
	'primaryType',
	'primaryTypeDisplayName',
	'types',
	'rating',
	'userRatingCount',
	'priceLevel',
	'regularOpeningHours',
	'photos',
	'googleMapsURI'
];

const DETAIL_FIELDS: string[] = [
	...NEARBY_FIELDS,
	'reviews',
	'websiteURI',
	'internationalPhoneNumber'
];

let optionsConfigured = false;

export async function loadMapsContext(apiKey: string): Promise<MapsContext> {
	if (!optionsConfigured) {
		setOptions({
			key: apiKey,
			v: 'weekly',
			language: 'en',
			region: 'GB'
		});
		optionsConfigured = true;
	}

	const [mapsLib, markerLib, placesLib, geocodingLib, coreLib] = await Promise.all([
		importLibrary('maps'),
		importLibrary('marker'),
		importLibrary('places'),
		importLibrary('geocoding'),
		importLibrary('core')
	]);

	const geocoder = new geocodingLib.Geocoder();

	return {
		Map: mapsLib.Map,
		Circle: mapsLib.Circle,
		InfoWindow: mapsLib.InfoWindow,
		AdvancedMarkerElement: markerLib.AdvancedMarkerElement,
		PinElement: markerLib.PinElement,
		Place: placesLib.Place,
		PlaceAutocompleteElement: placesLib.PlaceAutocompleteElement,
		SearchNearbyRankPreference: placesLib.SearchNearbyRankPreference,
		Geocoder: geocodingLib.Geocoder,
		LatLngBounds: coreLib.LatLngBounds,
		geocoder
	};
}

export function createLondonMap(
	ctx: MapsContext,
	container: HTMLElement,
	center: google.maps.LatLngLiteral,
	zoom: number
): google.maps.Map {
	return new ctx.Map(container, {
		center,
		zoom,
		mapId: 'DEMO_MAP_ID',
		internalUsageAttributionIds: ['gmp_git_agentsamples_v1.0.0'],
		mapTypeControl: false,
		streetViewControl: false,
		fullscreenControl: true,
		clickableIcons: false,
		gestureHandling: 'greedy'
	});
}

export function createSearchRadiusCircle(
	ctx: MapsContext,
	map: google.maps.Map,
	center: google.maps.LatLngLiteral,
	radiusMeters: number,
	visible: boolean
): google.maps.Circle {
	return new ctx.Circle({
		map: visible ? map : null,
		center,
		radius: radiusMeters,
		strokeColor: '#1d4ed8',
		strokeOpacity: 0.75,
		strokeWeight: 2,
		fillColor: '#3b82f6',
		fillOpacity: 0.08,
		clickable: false
	});
}

function mapPlaceToItem(
	place: google.maps.places.Place,
	fallbackCategory: PlaceCategory = 'restaurant',
	detailsLoaded = false
): PlaceItem | null {
	if (!place.location) return null;

	const lat = place.location.lat();
	const lng = place.location.lng();
	const types = place.types ?? [];
	const category = inferPlaceCategory(place.primaryType, types, fallbackCategory);

	let photoUrl: string | null = null;
	if (place.photos && place.photos.length > 0) {
		try {
			photoUrl = place.photos[0].getURI({ maxWidth: 640 });
		} catch {
			photoUrl = null;
		}
	}

	const reviews: PlaceReview[] = (place.reviews ?? []).map((review) => ({
		authorName: review.authorAttribution?.displayName ?? 'Google User',
		authorUri: review.authorAttribution?.uri ?? null,
		rating: review.rating ?? null,
		relativePublishTimeDescription: review.relativePublishTimeDescription ?? null,
		text: review.text ?? null
	}));

	return {
		id: place.id,
		displayName: place.displayName ?? 'Unnamed Place',
		formattedAddress: place.formattedAddress ?? 'Address unavailable',
		location: { lat, lng },
		category,
		primaryType: place.primaryType ?? null,
		primaryTypeDisplayName: place.primaryTypeDisplayName ?? null,
		types,
		rating: place.rating ?? null,
		userRatingCount: place.userRatingCount ?? null,
		priceLevel: place.priceLevel ?? null,
		weekdayDescriptions: place.regularOpeningHours?.weekdayDescriptions ?? [],
		photoUrl,
		googleMapsURI: place.googleMapsURI ?? null,
		websiteURI: place.websiteURI ?? null,
		internationalPhoneNumber: place.internationalPhoneNumber ?? null,
		reviews,
		detailsLoaded
	};
}

export async function searchNearbyPlaces(
	ctx: MapsContext,
	center: google.maps.LatLngLiteral,
	radiusMeters: number,
	categoryFilter: CategoryFilter
): Promise<PlaceItem[]> {
	const categoriesToQuery: PlaceCategory[] =
		categoryFilter === 'all' ? PLACE_CATEGORIES : [categoryFilter];
	const maxPerCategory = categoryFilter === 'all' ? 6 : 16;

	const results = await Promise.all(
		categoriesToQuery.map(async (cat) => {
			const { places } = await ctx.Place.searchNearby({
				fields: NEARBY_FIELDS,
				locationRestriction: {
					center,
					radius: radiusMeters
				},
				includedPrimaryTypes: [cat],
				maxResultCount: maxPerCategory,
				rankPreference: ctx.SearchNearbyRankPreference.POPULARITY,
				language: 'en',
				region: 'gb'
			});
			return places
				.map((p) => mapPlaceToItem(p, cat, false))
				.filter((item): item is PlaceItem => item !== null);
		})
	);

	const deduped = new Map<string, PlaceItem>();
	for (const group of results) {
		for (const item of group) {
			if (!deduped.has(item.id)) {
				deduped.set(item.id, item);
			}
		}
	}

	return Array.from(deduped.values()).sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0));
}

export async function searchPlacesByText(
	ctx: MapsContext,
	textQuery: string,
	center: google.maps.LatLngLiteral,
	radiusMeters: number
): Promise<PlaceItem[]> {
	const { places } = await ctx.Place.searchByText({
		textQuery,
		fields: NEARBY_FIELDS,
		locationBias: {
			center,
			radius: radiusMeters
		},
		maxResultCount: 16,
		language: 'en',
		region: 'gb'
	});

	return places
		.map((p) => mapPlaceToItem(p, 'restaurant', false))
		.filter((item): item is PlaceItem => item !== null);
}

export async function fetchFullPlaceDetails(
	ctx: MapsContext,
	placeId: string,
	fallbackCategory: PlaceCategory = 'restaurant'
): Promise<PlaceItem | null> {
	const place = new ctx.Place({ id: placeId });
	await place.fetchFields({ fields: DETAIL_FIELDS });
	return mapPlaceToItem(place, fallbackCategory, true);
}

export interface ForwardGeocodeMatch {
	center: google.maps.LatLngLiteral;
	formattedAddress: string;
	placeId: string;
	viewport: google.maps.LatLngBounds | null;
}

export async function forwardGeocodeAddress(
	ctx: MapsContext,
	address: string
): Promise<ForwardGeocodeMatch | null> {
	const { results } = await ctx.geocoder.geocode({
		address,
		region: 'GB'
	});
	const first = results[0];
	if (!first?.geometry?.location) return null;

	return {
		center: {
			lat: first.geometry.location.lat(),
			lng: first.geometry.location.lng()
		},
		formattedAddress: first.formatted_address,
		placeId: first.place_id,
		viewport: first.geometry.viewport ?? null
	};
}

export async function reverseGeocodePoint(
	ctx: MapsContext,
	latLng: google.maps.LatLngLiteral
): Promise<ReverseGeocodeInfo> {
	const response = await ctx.geocoder.geocode({ location: latLng });
	const first = response.results[0];

	const localityComp = first?.address_components?.find(
		(c) =>
			c.types.includes('neighborhood') ||
			c.types.includes('sublocality') ||
			c.types.includes('postal_town')
	);

	return {
		lat: latLng.lat,
		lng: latLng.lng,
		formattedAddress:
			first?.formatted_address ?? `${latLng.lat.toFixed(5)}, ${latLng.lng.toFixed(5)}`,
		placeId: first?.place_id ?? '',
		locality: localityComp?.long_name ?? null,
		plusCode: response.plus_code?.compound_code ?? response.plus_code?.global_code ?? null
	};
}

export function buildPlaceMarker(
	ctx: MapsContext,
	map: google.maps.Map,
	place: PlaceItem,
	isSelected: boolean,
	onSelect: (place: PlaceItem) => void
): google.maps.marker.AdvancedMarkerElement {
	const meta = CATEGORY_META[place.category];
	const pin = new ctx.PinElement({
		background: meta.background,
		borderColor: isSelected ? '#0f172a' : meta.borderColor,
		glyphColor: '#ffffff',
		glyphText: meta.glyphText,
		scale: isSelected ? 1.25 : 1.0
	});

	const marker = new ctx.AdvancedMarkerElement({
		map,
		position: place.location,
		title: `${place.displayName} (${meta.label})`,
		zIndex: isSelected ? 500 : 100
	});
	marker.append(pin);
	marker.style.cursor = 'pointer';
	marker.addEventListener('click', () => {
		onSelect(place);
	});

	return marker;
}

export function buildCommunitySpotMarker(
	ctx: MapsContext,
	map: google.maps.Map,
	spot: { name: string; lat: number; lng: number },
	isSelected: boolean,
	onSelect: () => void
): google.maps.marker.AdvancedMarkerElement {
	const pin = new ctx.PinElement({
		background: '#0f766e',
		borderColor: isSelected ? '#0f172a' : '#115e59',
		glyphColor: '#ffffff',
		glyphText: '★',
		scale: isSelected ? 1.25 : 1.05
	});

	const marker = new ctx.AdvancedMarkerElement({
		map,
		position: { lat: spot.lat, lng: spot.lng },
		title: `${spot.name} (Community Spot)`,
		zIndex: 600
	});
	marker.append(pin);
	marker.style.cursor = 'pointer';
	marker.addEventListener('click', onSelect);

	return marker;
}

export function buildInspectorPinMarker(
	ctx: MapsContext,
	map: google.maps.Map,
	position: google.maps.LatLngLiteral,
	title: string
): google.maps.marker.AdvancedMarkerElement {
	const pin = new ctx.PinElement({
		background: '#1d4ed8',
		borderColor: '#0f172a',
		glyphColor: '#ffffff',
		glyphText: '?',
		scale: 1.2
	});

	const marker = new ctx.AdvancedMarkerElement({
		map,
		position,
		title,
		zIndex: 700
	});
	marker.append(pin);
	return marker;
}
