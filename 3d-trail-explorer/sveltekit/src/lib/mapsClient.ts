import { importLibrary, setOptions } from '@googlemaps/js-api-loader';
import { buildElevationSamples } from './trailData.ts';
import type {
	AutocompletePrediction,
	ElevationSample,
	LandmarkPlace,
	LatLngPoint
} from './types.ts';

let configuredKey: string | null = null;

export function ensureMapsLoaderOptions(apiKey: string): void {
	if (!apiKey || configuredKey === apiKey) return;
	setOptions({
		key: apiKey,
		v: 'beta',
		libraries: ['maps3d', 'marker', 'places', 'elevation']
	});
	configuredKey = apiKey;
}

export async function loadMapsLibraries(apiKey: string) {
	ensureMapsLoaderOptions(apiKey);
	const [maps3dLib, markerLib, placesLib, elevationLib] = await Promise.all([
		importLibrary('maps3d'),
		importLibrary('marker'),
		importLibrary('places'),
		importLibrary('elevation')
	]);
	return { maps3dLib, markerLib, placesLib, elevationLib };
}

interface PlacesRestPlace {
	id?: string;
	displayName?: { text?: string };
	formattedAddress?: string;
	location?: { latitude?: number; longitude?: number };
	rating?: number;
	userRatingCount?: number;
	googleMapsUri?: string;
}

export async function searchPlacesWithFallback(
	textQuery: string,
	apiKey: string
): Promise<LandmarkPlace[]> {
	const trimmed = textQuery.trim();
	if (!trimmed) return [];

	// 1. Primary path for full-stack SvelteKit: server BFF proxy (/api/places/search)
	try {
		const res = await fetch('/api/places/search', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ textQuery: trimmed, maxResultCount: 5 })
		});
		if (res.ok) {
			const data = (await res.json()) as { places?: PlacesRestPlace[] };
			const mapped = (data.places ?? [])
				.filter((p) => p.location?.latitude != null && p.location?.longitude != null)
				.map((p): LandmarkPlace => ({
					id: p.id || `${p.location!.latitude},${p.location!.longitude}`,
					displayName: p.displayName?.text || trimmed,
					formattedAddress: p.formattedAddress || 'Lake Tahoe Basin, CA/NV',
					location: {
						lat: p.location!.latitude!,
						lng: p.location!.longitude!
					},
					rating: typeof p.rating === 'number' ? p.rating : undefined,
					userRatingCount:
						typeof p.userRatingCount === 'number' ? p.userRatingCount : undefined,
					googleMapsUri: p.googleMapsUri,
					source: 'places-search'
				}));
			if (mapped.length > 0) return mapped;
		}
	} catch {
		// Fall through to client-side Maps JS Places library
	}

	// 2. Fallback path: Maps JS API Place.searchByText (works with HTTP-referrer-restricted browser keys)
	if (!apiKey) return [];
	ensureMapsLoaderOptions(apiKey);
	const { Place } = await importLibrary('places');
	const { places } = await Place.searchByText({
		textQuery: trimmed,
		fields: [
			'id',
			'displayName',
			'formattedAddress',
			'location',
			'rating',
			'userRatingCount',
			'googleMapsURI'
		],
		maxResultCount: 5,
		locationBias: {
			center: { lat: 38.9542, lng: -120.1103 },
			radius: 35000
		}
	});

	return (places ?? [])
		.filter((p) => p.location != null)
		.map((p): LandmarkPlace => ({
			id: p.id,
			displayName: p.displayName || trimmed,
			formattedAddress: p.formattedAddress || 'Lake Tahoe Basin, CA/NV',
			location: {
				lat: p.location!.lat(),
				lng: p.location!.lng()
			},
			rating: typeof p.rating === 'number' ? p.rating : undefined,
			userRatingCount:
				typeof p.userRatingCount === 'number' ? p.userRatingCount : undefined,
			googleMapsUri: p.googleMapsURI ?? undefined,
			source: 'places-search'
		}));
}

interface RestAutocompleteSuggestion {
	placePrediction?: {
		placeId?: string;
		text?: { text?: string };
		structuredFormat?: {
			mainText?: { text?: string };
			secondaryText?: { text?: string };
		};
	};
}

export async function fetchAutocompleteWithFallback(
	input: string,
	apiKey: string
): Promise<AutocompletePrediction[]> {
	const trimmed = input.trim();
	if (trimmed.length < 2) return [];

	try {
		const res = await fetch('/api/places/autocomplete', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ input: trimmed })
		});
		if (res.ok) {
			const data = (await res.json()) as { suggestions?: RestAutocompleteSuggestion[] };
			const list = (data.suggestions ?? [])
				.map((s) => s.placePrediction)
				.filter((p): p is NonNullable<typeof p> => Boolean(p?.placeId))
				.map((p): AutocompletePrediction => ({
					placeId: p.placeId!,
					text: p.text?.text || p.structuredFormat?.mainText?.text || '',
					mainText: p.structuredFormat?.mainText?.text || p.text?.text || '',
					secondaryText: p.structuredFormat?.secondaryText?.text || ''
				}));
			if (list.length > 0) return list;
		}
	} catch {
		// Fall through to Maps JS SDK
	}

	if (!apiKey) return [];
	ensureMapsLoaderOptions(apiKey);
	const { AutocompleteSuggestion } = await importLibrary('places');
	const { suggestions } = await AutocompleteSuggestion.fetchAutocompleteSuggestions({
		input: trimmed,
		locationBias: {
			center: { lat: 38.9542, lng: -120.1103 },
			radius: 40000
		}
	});

	return (suggestions ?? [])
		.map((s) => s.placePrediction)
		.filter((p): p is google.maps.places.PlacePrediction => Boolean(p))
		.map((p): AutocompletePrediction => ({
			placeId: p.placeId,
			text: p.text.text,
			mainText: p.mainText?.text || p.text.text,
			secondaryText: p.secondaryText?.text || ''
		}));
}

export async function fetchPlaceDetailsById(
	placeId: string,
	apiKey: string
): Promise<LandmarkPlace | null> {
	if (!apiKey || !placeId) return null;
	ensureMapsLoaderOptions(apiKey);
	const { Place } = await importLibrary('places');
	const place = new Place({ id: placeId });
	await place.fetchFields({
		fields: [
			'id',
			'displayName',
			'formattedAddress',
			'location',
			'rating',
			'userRatingCount',
			'googleMapsURI'
		]
	});
	if (!place.location) return null;
	return {
		id: place.id,
		displayName: place.displayName || 'Selected Landmark',
		formattedAddress: place.formattedAddress || '',
		location: {
			lat: place.location.lat(),
			lng: place.location.lng()
		},
		rating: typeof place.rating === 'number' ? place.rating : undefined,
		userRatingCount:
			typeof place.userRatingCount === 'number' ? place.userRatingCount : undefined,
		googleMapsUri: place.googleMapsURI ?? undefined,
		source: 'places-autocomplete'
	};
}

export async function fetchElevationProfileWithFallback(
	path: LatLngPoint[],
	samples: number,
	apiKey: string
): Promise<ElevationSample[]> {
	// 1. Primary BFF endpoint (/api/elevation/profile)
	try {
		const res = await fetch('/api/elevation/profile', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ path, samples })
		});
		if (res.ok) {
			const data = (await res.json()) as {
				results?: Array<{
					elevation: number;
					location: LatLngPoint;
					resolution?: number;
				}>;
			};
			if (Array.isArray(data.results) && data.results.length > 0) {
				return buildElevationSamples(data.results);
			}
		}
	} catch {
		// Fall through to client-side ElevationService
	}

	// 2. Fallback: Maps JS SDK ElevationService.getElevationAlongPath
	if (!apiKey) return [];
	ensureMapsLoaderOptions(apiKey);
	const { ElevationService } = await importLibrary('elevation');
	const elevator = new ElevationService();
	const { results } = await elevator.getElevationAlongPath({ path, samples });
	return buildElevationSamples(
		results.map((r) => ({
			elevation: r.elevation,
			location: {
				lat: r.location?.lat() ?? 0,
				lng: r.location?.lng() ?? 0
			},
			resolution: r.resolution
		}))
	);
}

export async function fetchPointElevationWithFallback(
	point: LatLngPoint,
	apiKey: string
): Promise<number | null> {
	try {
		const res = await fetch('/api/elevation/profile', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ locations: [point] })
		});
		if (res.ok) {
			const data = (await res.json()) as {
				results?: Array<{ elevation: number }>;
			};
			if (Array.isArray(data.results) && data.results.length > 0) {
				return data.results[0].elevation;
			}
		}
	} catch {
		// Fall through to client-side ElevationService
	}

	if (!apiKey) return null;
	ensureMapsLoaderOptions(apiKey);
	const { ElevationService } = await importLibrary('elevation');
	const elevator = new ElevationService();
	const { results } = await elevator.getElevationForLocations({ locations: [point] });
	return results[0]?.elevation ?? null;
}
